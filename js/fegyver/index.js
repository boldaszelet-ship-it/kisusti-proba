// Kisüsti — fegyverek (2026-11-28, FEGYVEREK.md): Zsuzsi (nagyapa duplacsövű sörétese, a pajtában), Sólyom
// légpuska és Riasztó (gáz-riasztó pisztoly; a gazdabolt pultja alól). A körmenü „Fegyver” lapjáról kézbe veszed:
//   bal klikk / RT: lő · jobb klikk / LT: céloz (FOV-szűkítés, a cső a szemed elé) · R / X: újratölt
// v9 (2026-12-11, D-topshelf-20261211-01): a fegyver EMBERRE IS sül el — a régi „leereszkedik” szabály kivéve. A sörétes
// közelről öl, a légpuska sebez, a riasztó kábít; a sebzés, a halál, a vér és a tanúk a js/eroszak/ modulban
// (J.eroszak.sugar / .loves). A hangos lövés a faluban botrány, gyanú, körözés; a találat és a halál ennél is több.
//
//   J.fegyver = new Fegyverek(J, { hang, kezek, jatekos, camera })
//   .hasznal(pad)  → true, ha fegyver van kézben (a jatek.js bal klikkje / RT)   .elenged()
//   .celoz(be)     jobb klikk / LT                                              .ujratolt()
//   .update(dt)    a fő hurokban, a csíny után                                  .allapot() próbához
//   .celpontAdd({obj, r, fajta, nev, talalat(info)}) / .celpontTorol(obj)       vad, tárgy (más menetek)
//   .kabit(F, mp)  egy figura elkábítása (küldetéseknek)
import * as THREE from 'three';
import { regisztral } from '../kezek/targyak.js';
import { ikonRegisztral } from '../ui/v5/targyikonok.js';
import { EPITOK, hively, zsuzsi } from './modellek.js';
import { FEGYVEREK, FH, SZ, LOSZER, KINALAT, IKON } from './adat.js';
import { FegyverHangok } from './hangok.js';
import { vaszon } from '../../models/jarmuvek/alap.js';

const rv = a => a[(Math.random() * a.length) | 0];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const ELORE = V(0, 0, -1), XT = V(1, 0, 0), ZT = V(0, 0, 1);
function bazisQ(b) {
  const z = V(...b.ujj).normalize().negate(), y0 = V(...b.hat).normalize();
  const x = V().crossVectors(y0, z).normalize(), y = V().crossVectors(z, x);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}
/** A fogás: a csukló a fegyver terében (ujj/hat), a markolat közepe a csukló terében (poz); a bal kéz horgonya;
 *  csípőből a fegyver origója a kamera terében; célzáskor a nézőke ennyire a szem előtt (celzD). */
const FOGAS = {
  fg_zsuzsi: { ujj: [0, -0.6, -0.8], hat: [1, 0, 0], poz: [0, -0.031, -0.055], csipo: [0.15, -0.21, -0.42], celzD: 0.5,
    bal: { poz: [0, -0.018, -0.17], csoport: 'csovek', bazis: { ujj: [0.8, 0.35, -0.5], hat: [0, -1, 0] }, vall: [-0.08, -0.22, -0.12] } },
  fg_legpuska: { ujj: [0, -0.6, -0.8], hat: [1, 0, 0], poz: [0, -0.031, -0.055], csipo: [0.15, -0.21, -0.42], celzD: 0.6,
    bal: { poz: [0, -0.008, -0.2], bazis: { ujj: [0.8, 0.35, -0.5], hat: [0, -1, 0] }, vall: [-0.08, -0.22, -0.1] } },
  fg_riaszto: { ujj: [0, -0.3, -0.95], hat: [1, 0, 0], poz: [0, -0.031, -0.05], csipo: [0.17, -0.19, -0.4], celzD: 0.52, bal: null },
};
const csillagTex = () => vaszon(128, 128, (c, w) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,250,220,1)'); g.addColorStop(0.25, 'rgba(255,190,90,0.9)'); g.addColorStop(1, 'rgba(255,120,20,0)');
  c.fillStyle = g; c.beginPath();
  for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r = i % 2 ? 22 : 62; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
  c.fill();
});
const lyukTex = () => vaszon(64, 64, c => {
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, 'rgba(10,8,6,0.95)'); g.addColorStop(0.25, 'rgba(25,20,15,0.85)'); g.addColorStop(0.55, 'rgba(60,50,40,0.35)'); g.addColorStop(1, 'rgba(60,50,40,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
});

export class Fegyverek {
  constructor(J, { hang, kezek, jatekos, camera }) {
    this.J = J; this.kezek = kezek; this.jatekos = jatekos; this.camera = camera;
    this.hangok = new FegyverHangok(hang, camera);
    this.celpontok = []; this.hivelyek = []; this.lyukak = [];
    this.celz = 0; this.celzBe = false; this.rug = 0; this.rugPitch = 0; this.tolt = null; this.feszit = null; this.ujraT = 0; this.ravaszT = 0;
    this._uzenT = 0; this._kovT = {}; this._egerLe = false;
    this.fov0 = null; this.stat = { loves: 0, talalat: 0, lakoTalalat: 0, ures: 0, uveg: 0, vad: 0, tolt: 0 };
    this.utolso = null; this._ido = 0;
    this._regisztral();
    this._effektek();
    this._hud();
  }
  // ================================================================ állapot a simben (mentéssel együtt)
  get A() {
    const E = this.J.E; if (!E?.s) return this._tmp ||= { van: {}, loszer: { patron: 0, diabolo: 0, gazpatron: 0 }, tar: {}, zsuzsi: false };
    return (E.s.fegyver ||= { van: {}, loszer: { patron: 0, diabolo: 0, gazpatron: 0 }, tar: {}, zsuzsi: false });
  }
  nalad(id) { return !!this.A.van[id]; }
  ad(id, loszer = {}) {
    const A = this.A; A.van[id] = true; A.tar[id] ??= 0;
    for (const [k, v] of Object.entries(loszer)) A.loszer[k] = (A.loszer[k] || 0) + v;
    if (!A.tar[id]) { const F = FEGYVEREK[id]; const n = Math.min(F.tar, A.loszer[F.loszer] || 0); A.tar[id] = n; A.loszer[F.loszer] -= n; }
  }
  kezben() { const id = this.kezek.targyId; return id && FEGYVEREK[id] ? id : null; }
  szabad() { const J = this.J; return J.mod === 'jatek' && !J.ui?.isOpen?.() && !J.jarmuvek?.vezet && !J.I?.ust && !J.zarolva && !this.boltNyitva; }

  // ================================================================ kezek + ikonok
  _regisztral() {
    this.modell = {};
    for (const [id, f] of Object.entries(FOGAS)) {
      const Qwi = bazisQ(f), Qiw = Qwi.clone().invert(), e = new THREE.Euler().setFromQuaternion(Qiw, 'YXZ');
      f._Qwi = Qwi;
      regisztral(id, { nev: FEGYVEREK[id].nev, poz: 'fegyver', epit: () => (this.modell[id] = EPITOK[id]()), kez: { poz: f.csipo, rot: [0, 0, 0] },
        t: { poz: f.poz, rot: [e.x, e.y, e.z] }, hasznal: null, bal: f.bal || undefined,
        mozgat: (k, dt, elo) => this._kezPoz(id, dt, elo), balCel: (k, W, q) => this._balCel(id, W, q) });
      ikonRegisztral(id, IKON[id]);
    }
  }
  /** A csukló célja a kamera terében: a fegyver kívánt helyzetéből (csípő/célzás/rúgás/töltés), pontosan visszaszámolva. */
  _kezPoz(id, dt, elo) {
    const f = FOGAS[id], m = this.modell[id]; if (!m) return null;
    const c = this.celz, cel = m.userData.celzo;
    // csípő: a cső a 25 m-re lévő célkereszt-pont felé áll
    const Ph = V(...f.csipo), Qh = new THREE.Quaternion().setFromUnitVectors(ELORE, V(0, 0, -25).sub(Ph).normalize());
    Qh.multiply(new THREE.Quaternion().setFromAxisAngle(ZT, -0.07));
    // célzás: a szem a célzóvonal (a sín / a nézőke) fölött ~3 cm-rel (a tok ne takarja a célt), a fegyver celzD-re előtted (a közeli sík és a nagy kéz elkerülése)
    const Qa = new THREE.Quaternion(), Pa = V(0, -0.032, -f.celzD).sub(cel);
    const P = Ph.lerp(Pa, c), Q = Qh.slerp(Qa, c);
    const t = performance.now() / 1000, seb = Math.hypot(this.jatekos.vel.x, this.jatekos.vel.z);
    // légzés és járás (célzáskor alig)
    const k = 1 - c * 0.85;
    P.x += Math.sin(t * 1.1) * 0.002 * k + Math.cos(this.jatekos.bob) * 0.006 * Math.min(1, seb / 5) * k;
    P.y += Math.sin(t * 2.2) * 0.0015 * k + Math.abs(Math.sin(this.jatekos.bob)) * 0.008 * Math.min(1, seb / 5) * k;
    // rúgás: hátra és fel
    P.z += 0.075 * this.rug; P.y += 0.015 * this.rug;
    Q.multiply(new THREE.Quaternion().setFromAxisAngle(XT, 0.32 * this.rug));
    // újratöltés: a fegyver feljebb jön, a csőtorkolat lefelé, kissé balra fordul
    const T = this.tolt || this.feszit;
    if (T) {
      const u = T.t / T.dur, b = Math.sin(Math.min(1, u * 1.15) * Math.PI);
      P.x -= 0.05 * b; P.y += 0.04 * b; P.z += 0.06 * b;
      Q.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), 0.35 * b)).multiply(new THREE.Quaternion().setFromAxisAngle(ZT, -0.5 * b));
    }
    // előhúzás
    P.y -= (1 - elo) * 0.3; Q.premultiply(new THREE.Quaternion().setFromAxisAngle(XT, -0.9 * (1 - elo)));
    this._gunP = P; this._gunQ = Q;
    const Qw = Q.clone().multiply(f._Qwi);
    const W = P.clone().sub(V(...f.poz).applyQuaternion(Qw));
    const vall = V(0.19, -0.26, 0.12).lerp(V(0.1, -0.2, -0.06), c);
    return { W, q: Qw, vall, fogas: this.ravaszT > 0 ? 'elsut' : 'fegyver' };
  }
  /** Újratöltéskor a bal kéz a zsebből patront visz a csőfarhoz. */
  _balCel(id, W, q) {
    const T = this.tolt; if (!T || id !== 'fg_zsuzsi' || !this._gunP) return null;
    const u = T.t / T.dur;
    if (u < 0.32 || u > 0.86) return null;
    const zseb = V(-0.08, -0.42, -0.12), far = V(0, 0.07, -0.11).applyQuaternion(this._gunQ).add(this._gunP);
    const qz = bazisQ({ ujj: [0.3, 0.2, -1], hat: [-0.2, 1, 0] });
    let Wc, k;
    if (u < 0.46) { k = THREE.MathUtils.smoothstep(u, 0.32, 0.46); Wc = W.clone().lerp(zseb, k); }
    else if (u < 0.7) { k = THREE.MathUtils.smoothstep(u, 0.46, 0.64); Wc = zseb.clone().lerp(far, k); }
    else { k = THREE.MathUtils.smoothstep(u, 0.7, 0.86); Wc = far.clone().lerp(W, k); }
    return { W: Wc, q: q.clone().slerp(qz, u > 0.4 && u < 0.76 ? 1 : 0.5), fogas: u > 0.42 && u < 0.72 ? 'patron' : 'alatamaszt' };
  }

  // ================================================================ bemenet
  hasznal(pad = false) {
    const id = this.kezben(); if (!id) return false;
    if (!pad) this._egerLe = true;
    if (!this.szabad()) return true;
    if (this._elsoSzemely()) return true;   // harmadik személyből: előbb a szem elé emeli
    this.lo(id);
    return true;
  }
  elenged() { this._egerLe = false; }
  /** Célzás: az egér (jobb gomb) és a kontroller (LT) külön forrás; bármelyik tartja, céloz. */
  celoz(be, forras = 'eger') {
    (this._celzF ||= {})[forras] = !!be; this.celzBe = !!this.kezben() && Object.values(this._celzF).some(Boolean);
    if (this.celzBe && this.szabad()) this._elsoSzemely();
  }
  /** A fegyver első személyű (harmadik személyű tartás nincs): célzásra, lövésre átvált. true, ha most váltott. */
  _elsoSzemely() {
    const jm = this.J.jarmuvek; if (!jm || jm.vezet || jm.nezet !== 'harmadik') return false;
    jm.nezet = 'elso'; return true;
  }
  ujratolt() {
    const id = this.kezben(); if (!id || this.tolt || this.feszit) return false;
    const F = FEGYVEREK[id], A = this.A;
    if (!F.tolt || (A.tar[id] || 0) >= F.tar) return false;
    if (!(A.loszer[F.loszer] > 0)) { this._uzen(SZ.nincsLoszer); return false; }
    this.tolt = { id, t: 0, dur: F.tolt, lepes: 0 };
    this.stat.tolt++;
    return true;
  }

  // ================================================================ lövés
  lo(id) {
    const F = FEGYVEREK[id], A = this.A, most = this._ido;   // a játék órája (update(dt)), nem a falióra: a próba lép()-je is ezt látja
    if (this.tolt || this.feszit || most < this.ujraT || (this.kezek._elo ?? 1) < 0.9) return false;
    if (!(A.tar[id] > 0)) {
      this.stat.ures++; this.hangok.play('kattan'); this.ujraT = most + 0.3;
      if (!this.ujratolt()) this._uzen(A.loszer[F.loszer] > 0 ? SZ.ures : SZ.nincsLoszer);
      return false;
    }
    if (F.feszit && !this._feszitve) { this.feszit = { t: 0, dur: F.feszit, utana: true }; this.hangok.play('feszit'); return false; }
    this._feszitve = false;
    A.tar[id]--;
    this.ujraT = most + F.ujra; this.ravaszT = 0.12; this.stat.loves++;
    const cam = this.camera; cam.updateMatrixWorld();
    const o = cam.getWorldPosition(V()), dir = cam.getWorldDirection(V());
    const seb = Math.hypot(this.jatekos.vel.x, this.jatekos.vel.z);
    const szoras = F.szoras * (1 + (F.csipobol - 1) * (1 - this.celz)) + F.mozgas * Math.min(1, seb / 4);
    const torok = this._torkolat(id);
    // rúgás: a kéz, a kamera és a képernyő
    this.rug = 1; this.jatekos.pitch = Math.min(1.45, this.jatekos.pitch + F.rugas * (0.7 + Math.random() * 0.3)); this.jatekos.yaw += (Math.random() - 0.5) * F.rugas * 0.4;
    if (F.hangos) this.J.razas?.(F.fajta === 'soretes' ? 0.35 : 0.15);
    this._tuz(torok, dir, F);
    const lakott = this._lakott();
    this.hangok.play(F.fajta, null, { falu: lakott.lakott });
    const talalatok = [], emberek = [];
    if (F.fajta === 'gaz') this._gaz(o, dir, F, talalatok);
    else for (let i = 0; i < F.szem; i++) {
      const d = this._szor(dir, szoras);
      const h = this._sugar(o, d, F.tav, F);
      if (h) { talalatok.push(h); this._hatas(h, F, id, o); if (h.tip === 'ember' || h.tip === 'holttest') emberek.push({ h, d }); }
    }
    // emberi találat: a sörétszemek célpontonként összegezve, egyszerre (js/eroszak/: sebzés, vér, halál, tanúk)
    if (emberek.length) { try { this.J.eroszak?.loves(id, emberek, o); } catch (e) { console.error('[fegyver] erőszak:', e); } }
    if (id === 'fg_zsuzsi') this._csoCsere(id);
    this.utolso = { id, t: most, talalat: talalatok.map(h => h.tip), lakott: lakott.lakott };
    this.J.T?.esemeny?.({ type: 'loves', fegyver: id, pos: { x: o.x, y: o.y, z: o.z } });
    if (F.hangos) this._kovetkezmeny(id, lakott);
    try { this.J.elet?.fauna?.zaj?.(o.x, o.z, F.hangos ? 1 : 0.15, 'loves'); } catch (e) { /* az állat-modul (claude/kisusti-allatok) még nincs a main-ben */ }
    if (talalatok.length) this._jelol(talalatok.some(h => h.tip === 'ember' || h.tip === 'lako'), talalatok.some(h => h.tip === 'cel' || h.tip === 'uveg' || h.tip === 'fauna'));
    return true;
  }
  _szor(dir, a) {
    if (a <= 0) return dir.clone();
    const u = V().crossVectors(dir, Math.abs(dir.y) < 0.9 ? V(0, 1, 0) : XT).normalize(), w = V().crossVectors(dir, u);
    const r = a * Math.sqrt(Math.random()), f = Math.random() * Math.PI * 2;
    return dir.clone().addScaledVector(u, Math.cos(f) * r).addScaledVector(w, Math.sin(f) * r).normalize();
  }
  _torkolat(id) {
    const m = this.modell[id]; if (!m) return this.camera.getWorldPosition(V());
    const cs = m.userData.csovek; cs.updateWorldMatrix(true, false);
    return cs.localToWorld(cs.userData.torkolat.clone());
  }
  /** Egy sugár: a legközelebbi találat (ember vagy holttest — js/eroszak/ —, célpont, épület, talaj). */
  _sugar(o, d, tav, F) {
    let best = null;
    const em = this.J.eroszak?.sugar(o, d, tav);
    if (em) best = em;
    for (const c of this.celpontok) {
      if (c.halott || !c.obj.parent) continue;
      const w = c.obj.getWorldPosition(V()); if (c.h) w.y += c.h / 2;
      const t = gombMetsz(o, d, w, c.r); if (t != null && t < tav && (!best || t < best.t)) best = { tip: c.fajta === 'uveg' ? 'uveg' : 'cel', t, c };
    }
    // vad (az állat-modul felülete: J.elet.fauna.talal(ray, tav) → {id, faj, pont, tav})
    const fa = this.J.elet?.fauna;
    if (fa?.talal) { try { const h = fa.talal(new THREE.Ray(o, d), tav); if (h && (!best || h.tav < best.t)) best = { tip: 'fauna', t: h.tav, fa: h }; } catch (e) { /* */ } }
    // világ: épület (ütköző doboz) és talaj, 0,2 m-es lépésekkel
    const Vl = this.J.V, lim = best ? best.t : tav, p = V();
    for (let s = 0.4; s < lim; s += 0.2) {
      p.copy(o).addScaledVector(d, s);
      const ty = Vl.talaj(p.x, p.z);
      if (p.y <= ty) return { tip: 'fold', t: s, p: V(p.x, ty + 0.01, p.z), n: V(0, 1, 0) };
      const c = Vl.utk.inside(p.x, p.z, 0.02);
      if (c && p.y - ty < c.h) return { tip: 'fal', t: s, p: p.clone().addScaledVector(d, -0.05), n: d.clone().negate().setY(0).normalize() };
    }
    if (best) best.p = o.clone().addScaledVector(d, best.t);
    return best;
  }
  _hatas(h, F, id, o) {
    const hat = this.J.csiny?.hat;
    if (h.tip === 'fold' || h.tip === 'fal') {
      hat?.pamacsok(h.p, 2, h.tip === 'fold' ? 0x8a7558 : 0x9a9488, { r: 0.08, fel: 0.5, mp: 1.3, alfa: 0.5, seb: 0.3 });
      hat?.froccs(h.p, 4, h.tip === 'fold' ? 0x5a4830 : 0x7a746a, 1.4, { mp: 0.5, irany: h.n.clone().multiplyScalar(0.6) });
      if (Math.random() < (F.szem > 1 ? 0.35 : 1)) this.hangok.play('becsapodas', h.p);
      this._lyuk(h.p, h.n, F.fajta === 'soretes' ? 0.035 : 0.02);
    } else if (h.tip === 'uveg') {
      this._uvegTor(h.c, h.p); this.stat.talalat++;
    } else if (h.tip === 'cel') {
      this.stat.talalat++;
      const info = { seb: FH.vadSebzes[F.fajta] ?? 0.2, fegyver: id, pont: h.p, irany: h.p.clone().sub(o).normalize(), tav: h.t };
      hat?.froccs(h.p, 6, 0x6a1a12, 1.6, { mp: 0.6 });
      let elejt = false; try { elejt = !!h.c.talalat?.(info); } catch (e) { console.error(e); }
      this.J.T?.esemeny?.({ type: 'fegyverTalalat', fegyver: id, kit: h.c.nev || h.c.fajta });
      if (elejt) { h.c.halott = true; this.stat.vad++; this.J.T?.esemeny?.({ type: 'vadElejt', fajta: h.c.fajta, nev: h.c.nev }); }
    } else if (h.tip === 'fauna') {
      this.stat.talalat++;
      hat?.froccs(h.p, 6, 0x6a1a12, 1.6, { mp: 0.6 });
      let r = null; try { r = this.J.elet.fauna.sebez(h.fa.id, FH.vadSebzes[F.fajta] ?? 0.2, { x: o.x, z: o.z }); } catch (e) { console.warn('[fegyver] fauna:', e.message); }
      this.J.T?.esemeny?.({ type: 'fegyverTalalat', fegyver: id, kit: h.fa.faj });
      if (r?.halott) { this.stat.vad++; this.J.T?.esemeny?.({ type: 'vadElejt', fajta: r.faj || h.fa.faj }); }
    } else if (h.tip === 'ember') {
      // a sebzést a lövés végén, célpontonként egyszer a js/eroszak/ számolja (loves); itt csak a számláló és a hír
      this.stat.talalat++; this.stat.lakoTalalat++;
      if (F.fajta === 'legpuska') this.J.csiny?._botrany(FH.botranyCsip, 'csuzli', h.p);
      this.J.T?.esemeny?.({ type: 'fegyverTalalat', fegyver: id, kit: 'lako' });
    } else if (h.tip === 'holttest') this.stat.talalat++;
  }
  /** Riasztó: gázfelhő egy kúpban; a benne álló lakók kábultak. */
  _gaz(o, dir, F, talalatok) {
    const hat = this.J.csiny?.hat, tor = this._torkolat('fg_riaszto');
    for (let i = 0; i < 14; i++) { const p = tor.clone().addScaledVector(dir, 0.4 + i * 0.35); hat?.pamacsok(p, 1, 0xd8a050, { r: 0.1 + i * 0.05, fel: 0.15, mp: 2.2, alfa: 0.28, seb: 0.25 }); }
    const lakok = this.J.csiny?.lakok?.lista || [];
    const er = this.J.eroszak;
    for (const L of lakok) {
      if (!L.obj.visible || L.obj.userData.eroszakAll || (er && !er.sebezheto(L))) continue;   // gyerek nem; a földön fekvőt nem kábítja
      const w = L.obj.getWorldPosition(V()).add(V(0, 1.4, 0)), v = w.clone().sub(o), d = v.length();
      if (d > F.tav || v.normalize().dot(dir) < Math.cos(FH.gazKup)) continue;
      talalatok.push({ tip: 'lako', F: L, t: d, p: w });
      this.kabit(L, FH.kabitMp);
      this.stat.talalat++; this.stat.lakoTalalat++;
      this.J.csiny._botrany(FH.botranyGaz, 'petarda', w);
      if (!this._kovT.gazKor || this._ido * 1000 - this._kovT.gazKor > 30000) { this._kovT.gazKor = this._ido * 1000; this._korozes('gaz'); }
    }
  }
  /** Egy figura elkábítása (köhög, hátrál, dörzsöli a szemét). */
  kabit(F, mp = FH.kabitMp) {
    const cs = this.J.csiny; if (!cs || !F) return;
    cs.lakok.reagal(F, 'petarda', { x: this.jatekos.pos.x, z: this.jatekos.pos.z }, {});
    cs.lakok.buborek(F, rv(SZ.kabit), 2.4);
    const p = F.obj.getWorldPosition(V());
    this.hangok.play('kohoges', p, { rate: 0.9 + Math.random() * 0.25 });
    setTimeout(() => this.hangok.play('kohoges', F.obj.getWorldPosition(V()), { rate: 1.05 }), 1400);
    F.kabitIg = performance.now() + mp * 1000;
    this.J.eroszak?.kabit(F, mp);   // verekedésben ennyi ideig nem üt
    this.J.T?.esemeny?.({ type: 'kabit', kit: F.obj.name || F.kulcs });
  }

  // ================================================================ következmények
  _lakott() {
    const p = this.jatekos.pos, cs = this.J.csiny, korul = cs?.lakok?.korul(p.x, p.z, FH.hallTav) || [];
    const reg = this.J.regioId?.() || null, telepules = reg === 'falu' || reg === 'felveg' || reg === 'kisvaros';
    // a saját tanyán (célba lövés, vad) csak az számít lakottnak, ha valaki közvetlenül melletted áll
    const hatar = reg === 'tanya' || !reg ? FH.tanyaTav : FH.lakottTav;
    const kozel = korul.filter(k => k.d < hatar && !k.F.rendor);
    return { lakott: telepules || kozel.length > 0, hallotta: korul.length > 0, korul, reg };
  }
  _kovetkezmeny(id, L) {
    const J = this.J, E = J.E, p = this.jatekos.pos, most = this._ido * 1000;
    const reg = L.reg || 'tanya';
    if (L.lakott) {
      try { if (J.coop?.szerep !== 'kliens') E?.addSuspicion?.(reg, FH.gyanuLakott, 'loves'); } catch (e) { console.warn('[fegyver] gyanú:', e.message); }
      J.csiny?._botrany(FH.botranyLoves, 'petarda', p.clone());
      for (const k of L.korul.slice(0, 6)) if (k.d < 30 && !k.F.hiv && !k.F.r) J.csiny.lakok.reagal(k.F, 'petarda', { x: p.x, z: p.z }, {});
      const tanu = L.korul.find(k => !k.F.hiv && k.d < 40);
      if (tanu) J.csiny.lakok.buborek(tanu.F, rv(SZ.lovesFalu), 2.8);
      this._korozes('loves');
    } else if (L.hallotta && (!this._kovT.kint || most - this._kovT.kint > FH.kintSzunet * 1000)) {
      // kint (tanya, dűlő): percenként egyszer írja fel a Hivatal — a célba lövés sorozata ne gyűljön botránnyá
      this._kovT.kint = most;
      try { if (J.coop?.szerep !== 'kliens') E?.addSuspicion?.(reg, FH.gyanuKint, 'loves'); } catch (e) { /* */ }
      this._uzen(SZ.lovesKint);
    }
  }
  _korozes(ok) {
    const sz = this.J.sz; if (!sz?._korozesEmel || this.J.coop?.szerep === 'kliens') return;
    sz._korozesEmel(FH.korozesLoves, ok);
    sz._uldozHud?.();
  }
  // (2026-12-11) A „célvonal” — ember / hatóság a célban, a fegyver leereszkedik — kivéve: a v9 R-es irányban a fegyver
  // emberre is elsül (D-topshelf-20261211-01). A coop-társ ettől még nem célpont: a sugár csak a lakókat nézi (nincs baráti tűz).

  // ================================================================ újratöltés, hüvelyek, csövek
  _csoCsere(id) { /* a Zsuzsi: a kilőtt cső patronja üres marad (a talpa látszik, ha megtöröd) */ }
  _toltLep(dt) {
    const T = this.tolt; if (!T) return;
    T.t += dt; const u = T.t / T.dur, F = FEGYVEREK[T.id], m = this.modell[T.id], A = this.A;
    if (T.id === 'fg_zsuzsi') {
      const cs = m?.userData.csovek;
      const nyit = u < 0.2 ? THREE.MathUtils.smoothstep(u, 0.04, 0.2) : u < 0.82 ? 1 : 1 - THREE.MathUtils.smoothstep(u, 0.82, 0.92);
      if (cs) cs.rotation.x = -0.62 * nyit;
      if (T.lepes === 0 && u > 0.05) { T.lepes = 1; this.hangok.play('nyit'); }
      if (T.lepes === 1 && u > 0.21) { T.lepes = 2; this._kidob(T.id, 2 - (A.tar[T.id] || 0)); }
      if (T.lepes === 2 && u > 0.6) { T.lepes = 3; this.hangok.play('patron'); }
      if (T.lepes === 3 && u > 0.86) { T.lepes = 4; this.hangok.play('csuk'); }
    } else if (T.lepes === 0 && u > 0.15) { T.lepes = 1; this.hangok.play('tar'); }
    if (u >= 1) {
      const kell = F.tar - (A.tar[T.id] || 0), van = Math.min(kell, A.loszer[F.loszer] || 0);
      A.tar[T.id] = (A.tar[T.id] || 0) + van; A.loszer[F.loszer] -= van;
      if (m?.userData.csovek && T.id === 'fg_zsuzsi') m.userData.csovek.rotation.x = 0;
      this.tolt = null;
    }
  }
  _feszitLep(dt) {
    const T = this.feszit; if (!T) return;
    T.t += dt; const u = T.t / T.dur, m = this.modell.fg_legpuska;
    if (m) m.userData.csovek.rotation.x = -1.05 * Math.sin(Math.min(1, u) * Math.PI);
    if (u >= 1) { if (m) m.userData.csovek.rotation.x = 0; this.feszit = null; this._feszitve = true; if (T.utana && this._egerLe) this.lo('fg_legpuska'); }
  }
  /** A kilőtt hüvelyek kirepülnek a csőfarból, füstölögve, és koppannak a földön. */
  _kidob(id, n) {
    const m = this.modell[id]; if (!m || n <= 0) return;
    const cs = m.userData.csovek; cs.updateWorldMatrix(true, false);
    for (let i = 0; i < n; i++) {
      const h = hively(true), p = cs.localToWorld(V((i ? 1 : -1) * cs.userData.csoX, 0.04, 0.0));
      h.position.copy(p); h.quaternion.copy(cs.getWorldQuaternion(new THREE.Quaternion()));
      this.J.scene.add(h);
      const hatra = this.camera.getWorldDirection(V()).negate();
      const v = hatra.multiplyScalar(1.6 + Math.random()).add(V((Math.random() - 0.5) * 0.8, 2.4 + Math.random(), 0));
      this.hivelyek.push({ m: h, v, w: V(Math.random() * 14, Math.random() * 6, Math.random() * 14), t: 0, foldon: false, fust: 1.2 });
      this.hangok.play('hively', null, { kesl: 0.45 + i * 0.12 });
    }
  }
  _hivelyLep(dt) {
    const Vl = this.J.V, hat = this.J.csiny?.hat;
    for (const H of this.hivelyek) {
      H.t += dt;
      if (!H.foldon) {
        H.v.y -= 9.8 * dt; H.m.position.addScaledVector(H.v, dt);
        H.m.rotation.x += H.w.x * dt; H.m.rotation.y += H.w.y * dt; H.m.rotation.z += H.w.z * dt;
        const ty = Vl.talaj(H.m.position.x, H.m.position.z) + 0.011;
        if (H.m.position.y < ty) { H.m.position.y = ty; if (Math.abs(H.v.y) > 1.2) { H.v.y *= -0.3; H.v.x *= 0.5; H.v.z *= 0.5; } else { H.foldon = true; H.m.rotation.set(0, H.m.rotation.y, Math.PI / 2); } }
      }
      if (H.fust > 0 && hat) { H.fust -= dt; if (Math.random() < dt * 14) hat.pamacsok(H.m.position, 1, 0xb8b4ac, { r: 0.01, fel: 0.4, mp: 0.9, alfa: 0.25, seb: 0.03 }); }
      if (H.t > 25) { H.m.removeFromParent(); H.kesz = true; }
    }
    if (this.hivelyek.some(H => H.kesz)) this.hivelyek = this.hivelyek.filter(H => !H.kesz);
  }

  // ================================================================ hatások
  _effektek() {
    this.villanM = new THREE.SpriteMaterial({ map: csillagTex(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: 0xffffff });
    this.villan = new THREE.Sprite(this.villanM); this.villan.visible = false; this.villan.renderOrder = 10; this.J.scene.add(this.villan);
    this.villanT = 0;
    this.lyukM = new THREE.MeshBasicMaterial({ map: lyukTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
    this.lyukG = new THREE.PlaneGeometry(1, 1);
  }
  _tuz(p, dir, F) {
    const s = F.fajta === 'soretes' ? 0.55 : F.fajta === 'gaz' ? 0.32 : 0;
    if (s) { this.villan.position.copy(p).addScaledVector(dir, 0.06 + s * 0.2); this.villan.scale.setScalar(s * (0.8 + Math.random() * 0.4)); this.villanM.rotation = Math.random() * 6; this.villan.visible = true; this.villanT = 0.055; }
    const hat = this.J.csiny?.hat;
    if (hat && F.fajta !== 'legpuska') {
      hat.pamacsok(p.clone().addScaledVector(dir, 0.3), F.fajta === 'soretes' ? 5 : 2, 0xc8c2b8, { r: 0.08, fel: 0.25, mp: 1.8, alfa: 0.35, seb: 0.25 });
      hat.froccs(p, F.fajta === 'soretes' ? 10 : 4, 0xffc060, 3, { mp: 0.18, grav: 0.2, irany: dir.clone().multiplyScalar(1.5) });
    }
  }
  _lyuk(p, n, meret) {
    const m = new THREE.Mesh(this.lyukG, this.lyukM); m.position.copy(p).addScaledVector(n, 0.012); m.lookAt(p.clone().add(n)); m.scale.setScalar(meret * (0.8 + Math.random() * 0.5));
    m.rotation.z = Math.random() * 6; this.J.scene.add(m); this.lyukak.push(m);
    while (this.lyukak.length > 80) this.lyukak.shift().removeFromParent();
  }
  _uvegTor(c, p) {
    c.halott = true; c.obj.visible = false; this.stat.uveg++;
    this.hangok.play('uveg', p);
    const hat = this.J.csiny?.hat; hat?.froccs(p, 26, c.szin ?? 0x4f8a4a, 3, { mp: 1.2, fel: 1.2 }); hat?.froccs(p, 10, 0xe8f0e0, 2.5, { mp: 0.9 });
    try { c.talalat?.({}); } catch (e) { /* */ }
  }
  _jelol(ember, cel = false) {
    const el = this.hud.jel; el.classList.remove('be'); void el.offsetWidth; el.classList.add('be'); el.classList.toggle('piros', !!ember); el.classList.toggle('cel', !ember && !!cel);
  }
  _uzen(s) { const most = performance.now(); if (most - this._uzenT < 1200) return; this._uzenT = most; this.J.uzen?.(s); }

  // ================================================================ HUD: célkereszt, lőszer
  _hud() {
    if (!document.getElementById('fg-stilus')) {
      const st = document.createElement('style'); st.id = 'fg-stilus';
      st.textContent = `#fgHud{position:fixed;inset:0;pointer-events:none;z-index:6;display:none}#fgHud.be{display:block}
#fgHud .ck{position:absolute;left:50%;top:50%;width:0;height:0;transition:opacity .15s}
#fgHud .ck i{position:absolute;background:rgba(255,248,230,.88);box-shadow:0 0 2px rgba(0,0,0,.8)}
#fgHud .ck i:nth-child(1){left:calc(-1px);top:calc(-1px - var(--r) - 7px);width:2px;height:7px}
#fgHud .ck i:nth-child(2){left:calc(-1px);top:calc(var(--r) - 1px);width:2px;height:7px}
#fgHud .ck i:nth-child(3){top:-1px;left:calc(-1px - var(--r) - 7px);width:7px;height:2px}
#fgHud .ck i:nth-child(4){top:-1px;left:calc(var(--r) - 1px);width:7px;height:2px}
#fgHud .ck b{position:absolute;left:-1.5px;top:-1.5px;width:3px;height:3px;border-radius:50%;background:rgba(255,248,230,.95)}
#fgHud .jel{position:absolute;left:50%;top:50%;width:22px;height:22px;margin:-11px;opacity:0}
#fgHud .jel.be{animation:fgJel .28s ease-out}#fgHud .jel:before,#fgHud .jel:after{content:'';position:absolute;left:10px;top:-2px;width:2px;height:26px;background:#fff;transform:rotate(45deg)}
#fgHud .jel:after{transform:rotate(-45deg)}#fgHud .jel.piros:before,#fgHud .jel.piros:after{background:#ff5a3a}
@keyframes fgJel{0%{opacity:1;transform:scale(1.4)}100%{opacity:0;transform:scale(.9)}}
#fgHud .lsz{position:absolute;right:28px;bottom:118px;font:600 15px/1.25 Georgia,serif;color:#f3ead4;text-shadow:0 1px 3px #000;text-align:right}
#fgHud .lsz b{font-size:30px;letter-spacing:2px}#fgHud .lsz small{display:block;opacity:.8;font-weight:400}
#fgHud .jel.cel:before,#fgHud .jel.cel:after{background:#fff}`;
      document.head.appendChild(st);
    }
    const el = document.createElement('div'); el.id = 'fgHud';
    el.innerHTML = '<div class="ck"><i></i><i></i><i></i><i></i><b></b></div><div class="jel"></div><div class="lsz"></div>';
    document.body.appendChild(el);
    this.hud = { el, ck: el.querySelector('.ck'), jel: el.querySelector('.jel'), lsz: el.querySelector('.lsz'), k: '' };
  }
  _hudFrissit(id) {
    const H = this.hud, be = !!id && this.szabad() && this.jatekos.nezet !== 'harmadik';
    H.el.classList.toggle('be', be); if (!be) return;
    const F = FEGYVEREK[id], A = this.A, seb = Math.hypot(this.jatekos.vel.x, this.jatekos.vel.z);
    const sz = F.szoras * (1 + (F.csipobol - 1) * (1 - this.celz)) + F.mozgas * Math.min(1, seb / 4);
    const px = Math.max(3, Math.tan(sz) / Math.tan(this.camera.fov * Math.PI / 360) * innerHeight / 2);
    H.ck.style.setProperty('--r', px.toFixed(1) + 'px');
    const k = `${id}:${A.tar[id] || 0}:${A.loszer[F.loszer] || 0}`;
    if (k !== H.k) {
      H.k = k;
      H.lsz.innerHTML = `<b>${'●'.repeat(A.tar[id] || 0)}${'○'.repeat(Math.max(0, Math.min(F.tar, 6) - (A.tar[id] || 0)))}</b><small>${F.nev} · ${A.loszer[F.loszer] || 0} ${LOSZER[F.loszer].nev}</small>`;
    }
  }

  // ================================================================ célpontok (vad, tárgy) — más menetek
  /** Visszaadja a felvett célpontot (ezt módosítsd: .halott = false → újra lőhető). */
  celpontAdd(c) {
    if (!c?.obj) return null;
    const van = this.celpontok.find(x => x.obj === c.obj); if (van) return van;
    const u = { r: 0.4, fajta: 'vad', ...c }; this.celpontok.push(u); return u;
  }
  celpontTorol(obj) { this.celpontok = this.celpontok.filter(c => c.obj !== obj); }

  // ================================================================ fő hurok
  update(dt) {
    this._ido += dt;
    const id = this.kezben();
    const J = this.J;
    // célzás és FOV
    const celzCel = id && this.celzBe && this.szabad() && !this.tolt ? 1 : 0;
    this.celz += (celzCel - this.celz) * Math.min(1, dt * 11);
    if (id && !J.jarmuvek?.vezet) {
      if (this.fov0 == null) this.fov0 = this.camera.fov;
      const fov = THREE.MathUtils.lerp(this.fov0, FEGYVEREK[id].fov, this.celz);
      if (Math.abs(this.camera.fov - fov) > 0.01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
      this.jatekos.erz = this._erz0 ??= this.jatekos.erz;
      this.jatekos.erz = this._erz0 * (fov / this.fov0);
    } else if (this.fov0 != null) {
      if (!J.jarmuvek?.vezet) { this.camera.fov = this.fov0; this.camera.updateProjectionMatrix(); }
      this.fov0 = null; if (this._erz0) this.jatekos.erz = this._erz0; this._erz0 = null; this.celz = 0;
    }
    if (!id) { this.tolt = null; this.feszit = null; this.celzBe = false; this._celzF = {}; }
    this.rug = Math.max(0, this.rug - dt * 6.5); this.ravaszT = Math.max(0, this.ravaszT - dt);
    this._toltLep(dt); this._feszitLep(dt);
    // automata: a légpuska nyomva tartott gombbal sem lő sorozatot; a riasztó félautomata
    if (this.villanT > 0) { this.villanT -= dt; if (this.villanT <= 0) this.villan.visible = false; }
    this._hivelyLep(dt);
    this._kabitLep();
    this._hudFrissit(id);
    this.palya?.update(dt);
    this.bolt?.update?.(dt);
  }
  /** A kábult lakó a szemét dörzsöli: a csíny-reakció lezárja az animációt; itt csak a lejártát tartjuk számon. */
  _kabitLep() { /* a lakok.reagal('petarda') maga vezeti: ijedt → menekül → szid */ }

  allapot() {
    const A = this.A, id = this.kezben();
    return { kezben: id, van: { ...A.van }, loszer: { ...A.loszer }, tar: { ...A.tar }, celz: +this.celz.toFixed(2),
      tolt: !!this.tolt, feszit: !!this.feszit, hivelyek: this.hivelyek.length, lyukak: this.lyukak.length, stat: { ...this.stat }, utolso: this.utolso,
      hangok: { betoltve: Object.keys(this.hangok.buf).length, szol: this.hangok.szol, utolso: this.hangok.utolso }, fov: +this.camera.fov.toFixed(1),
      celpontok: this.celpontok.length };
  }
}

/** Sugár–függőleges henger metszés (a figura: talpa w, sugár r, magasság h). Visszaad: t vagy null. */
function hengerMetsz(o, d, w, r, h) {
  const ox = o.x - w.x, oz = o.z - w.z, a = d.x * d.x + d.z * d.z; if (a < 1e-8) return null;
  const b = 2 * (ox * d.x + oz * d.z), c = ox * ox + oz * oz - r * r, D = b * b - 4 * a * c; if (D < 0) return null;
  const t = (-b - Math.sqrt(D)) / (2 * a); if (t < 0) return null;
  const y = o.y + d.y * t; return y > w.y - 0.05 && y < w.y + h ? t : null;
}
function gombMetsz(o, d, c, r) {
  const v = V().subVectors(o, c), b = v.dot(d), cc = v.lengthSq() - r * r, D = b * b - cc; if (D < 0) return null;
  const t = -b - Math.sqrt(D); return t > 0 ? t : null;
}
export { hengerMetsz, gombMetsz, FOGAS };
