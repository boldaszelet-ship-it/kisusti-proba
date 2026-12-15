// Kisüsti — csínytevés (2026-11-18): nem halálos, idegesítő eszközök. A körmenü „Csíny” lapjáról kézbe veszed
// (Tab / LB), bal klikkel / RT-vel használod:
//   csúzli szilvamaggal (csíp, a lakó a fenekéhez kap) · záptojás (rákenődik, bűzfelhő, a falu elfordul tőle)
//   szódásszifon (nyomva tartva spriccel, kifogy, újratölt) · petárda (a lába elé, durran, mindenki ugrik)
//   kukoricadara (akire ráfröccsen, azt megtalálják a szomszéd tyúkjai)
// A lakók szitkozódnak, a második sértésnél papucsot dobnak vissza, a tanú telefonál, és ha a botrány elég nagy,
// Pocsai törzsőrmester kijön: kioktat, a hatóság jobban figyel (gyanú a környéken), másnap benne vagy a Hírmondóban.
// Coopban: minden dobás 'csiny' coop-eseményként megy (coop.esemeny, kliens → host → mindenki), mindenki a saját
// gépén szimulálja ugyanazt a röppályát; a játékost a SAJÁT gépe találja el (ő dönti el, és jelzi a többieknek).
//
//   J.csiny = new Csiny(J, { hang, kezek, jatekos, camera })
//   J.csiny.hasznal()  → true, ha csíny-eszköz van kézben (a jatek.js bal klikkje és a kontroller RT-je)
//   J.csiny.elenged() → a szifon elengedése;  J.csiny.update(dt) a fő hurokban;  J.csiny.kotCoop(coop)
import * as THREE from 'three';
import { ESZKOZOK, regisztralEszkozok, lovedekModell } from './eszkozok.js';
import { Hatasok } from './hatasok.js';
import { CsinyHangok } from './hangok.js';
import { Lakok, zarAnim } from './lakok.js';
import { Tyukok } from './tyukok.js';
import { TARS, TE, HIR, POCSAI } from './szovegek.js';
import { regioNal } from '../vilag/index.js';

export const CSH = {
  jatekosR: 0.42,           // m: a játékos hengere (találat)
  figuraR: 0.36,            // m: a figura hengere
  lovedekEletMp: 4,
  botranyTanu: 4,           // ennyi pontnál a legközelebbi lakó telefonál
  botranyRendor: 8,         // ennyinél Pocsai kijön
  botranyLecseng: 1 / 14,   // pont/mp
  gyanuPocsai: 10,          // Pocsai kioktatása: ennyi gyanú a környéken (sim.addSuspicion)
  buzR: 2.2,                // m: a záptojás bűzfelhője
  szifonHz: 12,             // a sugár találatvizsgálata (1/mp)
  rendorTav: 0,
};
const BOT = { csuzli: 1, tojas: 2, viz: 1, petarda: 1.5, tyuk: 2, buz: 0.5 };   // botránypont lakónként
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _w = new THREE.Vector3();
const r2 = v => Math.round(v * 100) / 100;

export class Csiny {
  constructor(J, { hang, kezek, jatekos, camera }) {
    regisztralEszkozok();
    this.J = J; this.kezek = kezek; this.jatekos = jatekos; this.camera = camera;
    this.hangok = new CsinyHangok(hang, camera);
    this.hat = new Hatasok(J);
    this.lakok = new Lakok(J, this);
    this.tyukok = new Tyukok(J, this.hangok, this.hat);
    this.lovedekek = [];
    this.ujraT = {}; this.szifon = { tart: ESZKOZOK.cs_szifon.tartaly, le: false, minT: 0, toltT: 0, tesztT: 0, hangT: 0, foltT: 0, ki: false };
    this.taviSzifon = new Map();   // társ-id → {be}
    this.botrany = 0; this.tanuVolt = false; this.aznapi = {};
    this.stat = { dob: 0, talalat: 0, lakoTalalat: 0, jatekosTalalat: 0, rendor: 0, kapott: 0 };
    this.coop = null; this._le = null; this._n = 0;
    this._buzT = 0; this._benne = false; this._fujT = 0;
  }
  /** Fúj: öklendező hang és a képernyőn a felirat. */
  _undor() { this._fujT = 6; this.hangok.play('undor', null); this.hat.kep.fuj(); }
  kotCoop(coop) {
    this._le?.(); this._le = null; this.coop = coop || null;
    if (coop) this._le = coop.on(e => { if (e.type === 'csiny' && e.ki !== coop.te) this._taviEsemeny(e); });
  }
  _kuld(e) { try { this.coop?.esemeny({ type: 'csiny', ...e }); } catch (x) { /* a szoba bezárult */ } }
  _nev(id) { return this.J.kj?.nevE?.(id) || 'Valaki'; }
  _tars(id) { return this.J.kj?.tarsak?.get(id) || null; }

  /** A kézben lévő csíny-eszköz (id) vagy null. */
  kezben() { const id = this.kezek.targyId; return id && ESZKOZOK[id] ? id : null; }
  szabad() { const J = this.J; return J.mod === 'jatek' && !J.ui?.isOpen?.() && !J.jarmuvek?.vezet && !J.I?.ust && !J.zarolva; }

  // ================================================================ használat
  /** Bal klikk / RT. Visszaad: true, ha csíny-eszköz van kézben (akkor a kezek.hasznal nem fut). */
  hasznal(pad = false) {
    if (this.nalamPapucs && this.szabad()) { this._papucsVissza(); return true; }
    const id = this.kezben(); if (!id) return false;
    if (!pad) this._egerLe = true;
    if (!this.szabad()) return true;
    const E = ESZKOZOK[id], most = performance.now() / 1000;
    if (E.fajta === 'viz') { this._szifonBe(); return true; }
    if ((this.ujraT[id] || 0) > most) return true;
    this.ujraT[id] = most + E.ujra;
    const cam = this.camera; cam.updateMatrixWorld();
    const dir = cam.getWorldDirection(new THREE.Vector3());
    const jobb = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
    const p0 = cam.getWorldPosition(new THREE.Vector3()).addScaledVector(dir, 0.55).addScaledVector(jobb, 0.14).add(new THREE.Vector3(0, -0.1, 0));
    // dobásnál egy kis emelés (a kéz ív fölött ereszti), a csúzli egyenesebben lő
    const fel = E.fajta === 'csuzli' ? 0.6 : 2.4;
    const v0 = dir.clone().multiplyScalar(E.seb).add(new THREE.Vector3(0, fel, 0)).add(this.jatekos.vel.clone().multiplyScalar(0.6));
    const seed = (Math.random() * 1e9) | 0;
    this.kezek.hasznal();
    this._dob(E.fajta, p0, v0, 'en', seed);
    this._kuld({ m: 'dob', f: E.fajta, p: [r2(p0.x), r2(p0.y), r2(p0.z)], v: [r2(v0.x), r2(v0.y), r2(v0.z)], s: seed });
    // az eldobott tárgy eltűnik a kézből, aztán „előveszed” a következőt
    if (E.fajta !== 'csuzli' && this.kezek.targyObj) { const o = this.kezek.targyObj; o.visible = false; setTimeout(() => { o.visible = true; if (this.kezek.targyObj === o) this.kezek._elo = 0; }, Math.max(250, E.ujra * 800)); }
    this.stat.dob++;
    return true;
  }
  elenged() { this._egerLe = false; }

  // ================================================================ a papucs visszadobása (mokas, 2026-11-28)
  /** A lakó papucsa a földön: 14 mp-ig felveheted (rálépsz), aztán bal klikkel visszadobod. */
  _papucsLe(p, F) {
    this._foldPapucs?.m?.removeFromParent();
    const m = lovedekModell('papucs'); if (!m) return;
    const y = V0(this.J, p.x, p.z) + 0.03; m.position.set(p.x, y, p.z); m.rotation.set(0, Math.random() * 6.28, 0); m.name = 'csiny:papucs-foldon';
    this.J.scene.add(m); this._foldPapucs = { m, F, t: 14 };
  }
  _papucsUpdate(dt, p) {
    if (this.nalamPapucs && (this.nalamPapucs.t -= dt) <= 0) this.nalamPapucs = null;
    const P = this._foldPapucs; if (!P) return;
    P.t -= dt; P.m.position.y += Math.sin(performance.now() / 160) * 0.0015;
    if (P.t <= 0) { P.m.removeFromParent(); this._foldPapucs = null; return; }
    if (!this.J.jarmuvek?.vezet && Math.hypot(P.m.position.x - p.x, P.m.position.z - p.z) < 1.25) {
      P.m.removeFromParent(); this._foldPapucs = null; this.nalamPapucs = { F: P.F, t: 25 };
      this.hangok.play('suhint', null); this.J.mokas?.csiny('papucsFel', {});
    }
  }
  _papucsVissza() {
    const N = this.nalamPapucs; this.nalamPapucs = null;
    const cam = this.camera; cam.updateMatrixWorld();
    const dir = cam.getWorldDirection(new THREE.Vector3());
    const p0 = cam.getWorldPosition(new THREE.Vector3()).addScaledVector(dir, 0.55).add(new THREE.Vector3(0, -0.1, 0));
    const v0 = dir.clone().multiplyScalar(17).add(new THREE.Vector3(0, 2.2, 0));
    const L = this._dob('papucs', p0, v0, 'en', (Math.random() * 1e9) | 0); L.gazda = N.F;
    this.stat.dob++;
  }

  // ================================================================ lövedékek
  _dob(fajta, p0, v0, ki, seed) {
    const m = lovedekModell(fajta);
    if (m) { m.position.copy(p0); m.name = 'csiny:lovedek'; this.J.scene.add(m); m.traverse(x => { if (x.isMesh) x.castShadow = false; }); }
    const L = { fajta, p: p0.clone(), p0: p0.clone(), v: v0.clone(), m, ki, seed, t: 0, grav: fajta === 'csuzli' ? ESZKOZOK.cs_csuzli.grav : 1, kesz: false, foldon: false, spin: new THREE.Vector3(Math.random() * 12, Math.random() * 12, Math.random() * 6) };
    if (fajta === 'petarda') { L.kanoc = ESZKOZOK.cs_petarda.kanoc; this.hangok.play('sziszeg', p0, { mp: L.kanoc }); }
    this.lovedekek.push(L);
    this.hangok.play(fajta === 'csuzli' ? 'gumi' : 'suhint', ki === 'en' ? null : p0);
    if (ki !== 'en') { const t = this._tars(ki); if (t) zarAnim(t.sz, 'atad', 0.6, { sebesseg: 1.5 }); }
    else if (this.jatekos.nezet === 'harmadik' && this.jatekos.figura) zarAnim(this.jatekos.figura, 'atad', 0.6, { sebesseg: 1.5 });
    return L;
  }
  /** A lakó visszadob egy papucsot (célpont: a dobó — 'en' = mi, vagy a társ id-je). */
  papucsDob(F, dobo) {
    const cel = this._celPoz(dobo); if (!cel) return;
    const w = this.lakok.vilagPoz(F), p0 = new THREE.Vector3(w.x, w.y + 1.5, w.z);
    const d = Math.hypot(cel.x - p0.x, cel.z - p0.z); if (d > 20 || d < 0.8) return;
    // ív a cél fejmagasságára; a lakó nem mesterlövész: kis szórás
    const T = Math.max(0.35, d / 13), ty = cel.y + 1.45;
    const v0 = new THREE.Vector3((cel.x - p0.x) / T + (Math.random() - 0.5) * 0.8, (ty - p0.y + 0.5 * 9.8 * T * T) / T, (cel.z - p0.z) / T + (Math.random() - 0.5) * 0.8);
    const L = this._dob('papucs', p0, v0, 'lako', 0);
    L.F = F; L.cel = dobo;
  }
  _celPoz(dobo) {
    if (dobo === 'en') return this.J.jatekosPoz?.() || this.jatekos.pos;
    const t = this._tars(dobo); return t?.obj?.visible ? t.obj.position : null;
  }

  _lovedekUpdate(L, dt) {
    const V = this.J.V, n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
    for (let k = 0; k < n && !L.kesz; k++) {
      L.t += h;
      if (L.foldon) { L.v.multiplyScalar(1 - h * 6); }
      else L.v.y -= 9.8 * L.grav * h;
      L.p.addScaledVector(L.v, h);
      if (L.fajta === 'petarda') {
        // kanóc: szikra; a végén durran (ott, ahol épp van)
        L.kanoc -= h;
        if (Math.random() < h * 40) this.hat.froccs(L.p, 1, 0xffb040, 1.2, { fel: 2, mp: 0.35, grav: 0.4 });
        if (L.kanoc <= 0) { this._durr(L); return; }
      }
      if (!L.foldon) {
        // figura
        const F = L.fajta !== 'papucs' || L.ki === 'en' ? this.lakok.talal(L.p, CSH.figuraR) : null;
        if (L.fajta === 'papucs' && L.cel === 'en') { const jp = this.J.jatekosPoz?.() || this.jatekos.pos; L.minD = Math.min(L.minD ?? 99, Math.hypot(L.p.x - jp.x, L.p.z - jp.z)); }
        if (F) { this._talalFigura(L, F); if (L.kesz) return; }
        // a saját játékos (más dobta: a mi gépünk dönt)
        if (L.ki !== 'en' && this._bennJatekos(L.p)) {
          // a petárda nem tűnik el rajtam: a lábam elé esik, és ott durran (mint a társnál és a lakónál)
          if (L.fajta === 'petarda') { L.v.set(0, 0, 0); L.foldon = true; L.p.y = V0(this.J, L.p.x, L.p.z) + 0.02; continue; }
          this._talalEn(L); return;
        }
        // társ (a látványhoz; a társ saját gépe dönti el, és jelzi)
        if (this.J.kj) for (const [id, t] of this.J.kj.tarsak) {
          if (id === L.ki || !t.obj.visible) continue;
          const o = t.obj.position;
          if (Math.hypot(L.p.x - o.x, L.p.z - o.z) < CSH.jatekosR && L.p.y > o.y && L.p.y < o.y + 1.85) { this._talalTars(L, id, t); return; }
        }
      }
      // fal (ütköző doboz)
      const ty = V.talaj(L.p.x, L.p.z), c = V.utk.inside(L.p.x, L.p.z, 0.04);
      if (c && L.p.y - ty < c.h) {
        const nrm = _d.set(-L.v.x, 0, -L.v.z).normalize().clone();
        L.p.addScaledVector(nrm, 0.06);
        if (L.fajta === 'petarda') { L.v.x *= -0.3; L.v.z *= -0.3; continue; }
        this._becsapod(L, nrm, true); return;
      }
      // föld
      if (L.p.y <= ty + 0.02) {
        L.p.y = ty + 0.02;
        if (L.fajta === 'petarda') { if (Math.abs(L.v.y) > 1.5) { L.v.y *= -0.32; L.v.x *= 0.55; L.v.z *= 0.55; } else { L.v.y = 0; L.foldon = true; } continue; }
        this._becsapod(L, new THREE.Vector3(0, 1, 0), false); return;
      }
    }
    if (L.m) {
      L.m.position.copy(L.p);
      if (!L.foldon) { L.m.rotation.x += L.spin.x * dt; L.m.rotation.y += L.spin.y * dt; L.m.rotation.z += L.spin.z * dt; }
      else if (L.fajta === 'petarda') L.m.rotation.set(Math.PI / 2, L.m.rotation.y, 0);
    }
    if (L.t > CSH.lovedekEletMp && L.fajta !== 'petarda') this._torolL(L);
  }
  _bennJatekos(p) {
    if (this.J.jarmuvek?.vezet) return false;
    const j = this.jatekos.pos; return Math.hypot(p.x - j.x, p.z - j.z) < CSH.jatekosR && p.y > j.y && p.y < j.y + 1.85;
  }
  _torolL(L) { L.kesz = true; L.m?.removeFromParent(); }

  // ================================================================ találatok
  _talalFigura(L, F) {
    const p = L.p.clone(), w = this.lakok.vilagPoz(F);
    const nrm = new THREE.Vector3(p.x - w.x, 0, p.z - w.z).normalize();
    const src = { x: L.p0.x, z: L.p0.z }, dobo = L.ki === 'en' ? 'en' : L.ki;
    let fajta = L.fajta;
    if (L.fajta === 'petarda') { L.p.set(p.x + nrm.x * 0.45, V0(this.J, p.x + nrm.x * 0.45, p.z + nrm.z * 0.45) + 0.02, p.z + nrm.z * 0.45); L.v.set(0, 0, 0); L.foldon = true; return; }   // a lába elé esik
    this._torolL(L);
    if (L.fajta === 'csuzli') { this.hangok.play('pattan', p); this.hat.froccs(p, 4, 0x6a4a2a, 1.2, { mp: 0.6 }); }
    else if (L.fajta === 'tojas') {
      this.hangok.play('loccs', p); this.hat.folt(p, nrm, 'tojas', 0.42, F.obj, 30);
      this.hat.froccs(p, 22, 0xf0c030, 2.2, { irany: nrm.clone().multiplyScalar(0.4), mp: 1 }); this.hat.froccs(p, 10, 0xe8e0c0, 1.6, { mp: 0.9 });
      this.hat.buzfelho(p, { obj: F.obj, r: CSH.buzR, mp: 9 });
    } else if (L.fajta === 'dara') {
      this.hangok.play('zacsko', p); this.hat.froccs(p, 40, 0xe8b832, 2, { mp: 1.4 });
      this.hat.folt(p, nrm, 'dara', 0.4, F.obj, 14);
      this.tyukok.hiv(() => F.obj.getWorldPosition(new THREE.Vector3()), L.seed, { mp: 10 });
      fajta = 'tyuk';
    } else if (L.fajta === 'papucs') {   // a visszadobott papucs (mokas, 2026-11-28): csattan, a lakó a fejéhez kap
      this.hangok.play('papucs', p); this.hat.pamacsok(p, 3, 0x9a8a70, { r: 0.12, mp: 0.8, alfa: 0.35 }); fajta = 'csuzli';
      if (L.ki === 'en') this.J.mokas?.csiny(L.gazda && L.gazda === F ? 'visszakapta' : 'talal', { fajta: 'papucs', pos: p, hiv: !!(F.hiv || F.rendor), en: true });
    }
    if (L.ki === 'en' && L.fajta !== 'papucs') this.J.mokas?.csiny('talal', { fajta, pos: p, hiv: !!(F.hiv || F.rendor), en: true });
    const r = this.lakok.reagal(F, fajta, src, { dobo });
    this.stat.talalat++; this.stat.lakoTalalat++;
    if (L.ki === 'en') this._botrany((BOT[fajta] || 1) * (F.hiv ? 2 : 1) + (F.rendor ? 2 : 0), fajta, p);
    return r;
  }
  /** Föld vagy fal: a hatás a helyén. */
  _becsapod(L, nrm, fal) {
    const p = L.p.clone(); this._torolL(L);
    if (L.fajta === 'csuzli') { this.hangok.play(fal ? 'koppan' : 'pattan', p); this.hat.pamacsok(p, 2, 0x9a8a70, { r: 0.05, mp: 0.8, alfa: 0.4, seb: 0.2 }); }
    else if (L.fajta === 'tojas') {
      this.hangok.play('loccs', p); this.hat.folt(p, nrm, 'tojas', fal ? 0.5 : 0.65, null, 40);
      this.hat.froccs(p, 22, 0xf0c030, 2, { mp: 1 }); this.hat.froccs(p, 10, 0xe8e0c0, 1.5, { mp: 0.9 });
      this.hat.buzfelho(p, { r: CSH.buzR * 0.8, mp: 7 });
    } else if (L.fajta === 'dara') {
      this.hangok.play('zacsko', p); this.hat.froccs(p, 40, 0xe8b832, 2, { mp: 1.4 });
      if (!fal) this.hat.folt(p, nrm, 'dara', 1.4, null, 16);
      // akihez a legközelebb esett (1,8 m-en belül), azt találják meg a tyúkok; különben a földön lévő darát eszik
      const k = this.lakok.korul(p.x, p.z, 1.8)[0];
      if (k) { this.tyukok.hiv(() => k.F.obj.getWorldPosition(new THREE.Vector3()), L.seed, { mp: 10 }); this.lakok.reagal(k.F, 'tyuk', { x: L.p0.x, z: L.p0.z }, { dobo: L.ki }); if (L.ki === 'en') this._botrany(BOT.tyuk, 'tyuk', p); }
      else if (L.ki !== 'en' && !this.J.jarmuvek?.vezet && Math.hypot(p.x - this.jatekos.pos.x, p.z - this.jatekos.pos.z) < 1.8) this._talalEn(L);
      else { const fp = p.clone(); this.tyukok.hiv(() => fp, L.seed, { mp: 8 }); }
    } else if (L.fajta === 'papucs') {
      this.hangok.play('papucs', p); this.hat.pamacsok(p, 2, 0x9a8a70, { r: 0.1, mp: 0.8, alfa: 0.3 });
      if (L.cel === 'en') { if ((L.minD ?? 99) < 2.2) this.J.mokas?.csiny('kikerul', { pos: p }); this._papucsLe(p, L.F); }
    }
  }
  /** Engem talált el (más dobta, vagy a lakó papucsa): a képernyőn, a kamerán, a hangban. */
  _talalEn(L) {
    const f = L.fajta, J = this.J, p = L.p.clone(); this._torolL(L);
    this.stat.kapott++;
    J.mokas?.csiny('kapott', { fajta: f });
    if (f === 'papucs') this._papucsLe(new THREE.Vector3(this.jatekos.pos.x + (Math.random() - 0.5), 0, this.jatekos.pos.z + (Math.random() - 0.5)), L.F);
    const dir = new THREE.Vector3(L.v.x, 0, L.v.z).normalize();
    const lok = (ero, fel = 0) => { this.jatekos.vel.addScaledVector(dir, ero); if (fel && this.jatekos.foldon) { this.jatekos.vy = fel; this.jatekos.foldon = false; } };
    if (f === 'csuzli') { this.hangok.play('pattan', null); J.razas?.(0.5); lok(1.5); this.hat.kep.villanas(0.15); }
    else if (f === 'tojas') { this.hangok.play('loccs', null); this.hat.kep.maszat('tojas', 2); this.hat.kep.buz(9); setTimeout(() => this._undor(), 450); this._benne = true; J.razas?.(0.8); lok(2.5); this.hat.buzfelho(p, { obj: { position: this.jatekos.pos }, r: CSH.buzR, mp: 9 }); }
    else if (f === 'dara') { this.hangok.play('zacsko', null); this.hat.kep.maszat('dara', 1); this.tyukok.hiv(() => this.jatekos.pos, L.seed, { mp: 9 }); this._tyukonT = 9; }
    else if (f === 'papucs') { this.hangok.play('papucs', null); this.hat.kep.maszat('sar', 1); J.razas?.(1.1); lok(3, 1.8); }
    const tole = L.ki === 'lako' ? null : L.ki;
    if (f !== 'papucs' && tole) { J.uzen?.(TE[f]?.(this._nev(tole)) || ''); this._kuld({ m: 'eltalalt', f, tole }); }
    else if (f === 'papucs') { J.uzen?.(TE.papucs()); this._kuld({ m: 'eltalalt', f: 'papucs' }); }
  }
  /** Társat talált el (nálam csak a látvány: folt a figurán, összerezzen). */
  _talalTars(L, id, t) {
    const p = L.p.clone(), o = t.obj.position, nrm = new THREE.Vector3(p.x - o.x, 0, p.z - o.z).normalize();
    if (L.fajta === 'petarda') { L.v.set(0, 0, 0); L.foldon = true; L.p.y = V0(this.J, L.p.x, L.p.z) + 0.02; return; }
    this._torolL(L);
    zarAnim(t.sz, L.fajta === 'viz' ? 'ijedt' : 'megrezzen', 0.7);
    if (L.fajta === 'tojas') { this.hangok.play('loccs', p); this.hat.folt(p, nrm, 'tojas', 0.42, t.obj, 30); this.hat.froccs(p, 20, 0xf0c030, 2, { mp: 1 }); this.hat.buzfelho(p, { obj: t.obj, r: CSH.buzR, mp: 9 }); }
    else if (L.fajta === 'dara') { this.hangok.play('zacsko', p); this.hat.froccs(p, 40, 0xe8b832, 2, { mp: 1.4 }); this.tyukok.hiv(() => t.obj.position, L.seed, { mp: 9 }); }
    else if (L.fajta === 'papucs') this.hangok.play('papucs', p);
    else this.hangok.play('pattan', p);
    if (L.ki === 'en') { this.stat.talalat++; this.stat.jatekosTalalat++; }
  }
  _durr(L) {
    const p = L.p.clone(), J = this.J; this._torolL(L);
    this.hangok.play('durr', p); this.hat.villanas(p);
    this.hat.pamacsok(p, 10, 0xb8b2a6, { r: 0.4, fel: 0.8, mp: 3.2, alfa: 0.55, seb: 0.8 });
    this.hat.froccs(p, 26, 0xffc060, 5, { fel: 1.4, mp: 0.45, grav: 0.3 });
    this.hat.froccs(p, 14, 0xc22a22, 3, { fel: 2.2, mp: 2.2, grav: 0.15 });   // piros papírfoszlány
    this.hat.folt(new THREE.Vector3(p.x, V0(J, p.x, p.z), p.z), new THREE.Vector3(0, 1, 0), 'korom', 0.9, null, 45);
    // én: rázkódás a távolság szerint; közel: villanás, fülcsengés, megbotlasz
    const d = Math.hypot(p.x - this.jatekos.pos.x, p.z - this.jatekos.pos.z);
    if (d < 12) J.razas?.(Math.min(1.4, 2.4 / Math.max(1, d)));
    if (d < 3.5 && !J.jarmuvek?.vezet) {
      this.hat.kep.villanas(0.7); this.hangok.play('fulcseng'); const a = new THREE.Vector3(this.jatekos.pos.x - p.x, 0, this.jatekos.pos.z - p.z).normalize();
      this.jatekos.vel.addScaledVector(a, 4); if (this.jatekos.foldon) { this.jatekos.vy = 2.6; this.jatekos.foldon = false; }
      if (L.ki !== 'en' && L.ki !== 'lako') { J.uzen?.(TE.petarda(this._nev(L.ki))); this._kuld({ m: 'eltalalt', f: 'petarda', tole: L.ki }); }
    }
    // a lakók ugranak (12 m), a közeliek menekülnek
    let db = 0;
    for (const { F } of this.lakok.korul(p.x, p.z, 12)) { this.lakok.reagal(F, 'petarda', { x: p.x, z: p.z }, { dobo: L.ki }); db++; }
    if (this.J.kj) for (const [, t] of this.J.kj.tarsak) if (t.obj.visible && Math.hypot(t.obj.position.x - p.x, t.obj.position.z - p.z) < 5) zarAnim(t.sz, 'ijedt', 1.2);
    if (L.ki === 'en' && db) this._botrany(BOT.petarda * Math.min(4, db), 'petarda', p);
    if (L.ki === 'en') J.mokas?.csiny('durr', { pos: p, db });
  }

  // ================================================================ szódásszifon
  _szifonBe() {
    const S = this.szifon;
    if (S.ki) { this.hangok.play('fuj', null); return; }
    if (!S.le) { S.le = true; S.minT = 0.6; this._kuld({ m: 'szifon', be: 1 }); }
    else S.minT = Math.max(S.minT, 0.6);
  }
  _szifonKi() { const S = this.szifon; if (!S.le) return; S.le = false; this._kuld({ m: 'szifon', be: 0 }); }
  /** A sugár egy forrásból (pozíció, irány): cseppek, találat. sajat: a mi sugarunk (a botrány a miénk). */
  _sugar(dt, p0, dir, ki, allapot) {
    const E = ESZKOZOK.cs_szifon;
    // cseppek
    const n = Math.round(dt * 110);
    for (let i = 0; i < n; i++) {
      const s = 0.04, v = dir.clone().multiplyScalar(E.seb * (0.9 + Math.random() * 0.2)).add(new THREE.Vector3((Math.random() - 0.5) * s * E.seb, (Math.random() - 0.5) * s * E.seb, (Math.random() - 0.5) * s * E.seb));
      this.hat.csepp.add(p0.x, p0.y, p0.z, v.x, v.y, v.z, _c.set(0xd8ecf6), 0.75, 0.9, 1);
    }
    allapot.hangT -= dt; if (allapot.hangT <= 0) { allapot.hangT = 0.3; this.hangok.play('szifon', ki === 'en' ? null : p0, { mp: 0.34 }); }
    // találat: a röppálya végigjárása
    allapot.tesztT -= dt; if (allapot.tesztT > 0) return;
    allapot.tesztT = 1 / CSH.szifonHz;
    const V = this.J.V, p = p0.clone(), v = dir.clone().multiplyScalar(E.seb), h = 0.025;
    for (let k = 0; k < 60; k++) {
      v.y -= 9.8 * h; p.addScaledVector(v, h);
      const F = this.lakok.talal(p, CSH.figuraR + 0.08);
      if (F) {
        F._viz = (F._viz || 0) + 1;
        this.hat.froccs(p, 4, 0xd8ecf6, 1.4, { mp: 0.6 });
        allapot.csobT = (allapot.csobT || 0) - 1 / CSH.szifonHz; if (allapot.csobT <= 0) { allapot.csobT = 0.45; this.hangok.play('csobban', p); }
        if (F._viz >= 3 && (!F.r || F.r.fajta !== 'viz')) { F._viz = 0; this.lakok.reagal(F, 'viz', { x: p0.x, z: p0.z }, { dobo: ki }); this.stat.lakoTalalat++; if (ki === 'en') this._botrany(BOT.viz * (F.hiv ? 2 : 1), 'viz', p); }
        return;
      }
      if (ki !== 'en' && this._bennJatekos(p)) {
        allapot.enT = (allapot.enT || 0) - 1 / CSH.szifonHz;
        if (allapot.enT <= 0) { allapot.enT = 0.5; this.hat.kep.maszat('viz', 3); this.hangok.play('csobban', null); }
        if (!allapot.jelzett) { allapot.jelzett = true; this.J.uzen?.(TE.viz(this._nev(ki))); this._kuld({ m: 'eltalalt', f: 'viz', tole: ki }); this.stat.kapott++; }
        return;
      }
      if (this.J.kj) for (const [id, t] of this.J.kj.tarsak) {
        if (id === ki || !t.obj.visible) continue; const o = t.obj.position;
        if (Math.hypot(p.x - o.x, p.z - o.z) < CSH.jatekosR && p.y > o.y && p.y < o.y + 1.85) { this.hat.froccs(p, 4, 0xd8ecf6, 1.4, { mp: 0.6 }); if (Math.random() < 0.3) zarAnim(t.sz, 'ijedt', 0.6); return; }
      }
      const ty = V.talaj(p.x, p.z), c = V.utk.inside(p.x, p.z, 0.04);
      if ((c && p.y - ty < c.h) || p.y <= ty) {
        allapot.foltT = (allapot.foltT || 0) - 1 / CSH.szifonHz;
        if (allapot.foltT <= 0 && p.y <= ty + 0.05) { allapot.foltT = 0.5; this.hat.folt(new THREE.Vector3(p.x, ty, p.z), new THREE.Vector3(0, 1, 0), 'nedves', 0.7, null, 12); }
        return;
      }
    }
  }
  _szifonUpdate(dt) {
    const S = this.szifon, E = ESZKOZOK.cs_szifon;
    if (S.ki) { S.toltT -= dt; if (S.toltT <= 0) { S.ki = false; S.tart = E.tartaly; } }
    if (S.le && (this.kezben() !== 'cs_szifon' || !this.szabad())) this._szifonKi();
    if (S.le) {
      S.minT -= dt;
      // nyomva tartva megy tovább; a kontroller egy nyomása 0,6 mp-es löket
      if (S.minT <= 0 && !this._egerLe) { this._szifonKi(); }
      else {
        S.tart -= dt;
        const cam = this.camera, dir = cam.getWorldDirection(new THREE.Vector3());
        const jobb = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
        const p0 = cam.getWorldPosition(new THREE.Vector3()).addScaledVector(dir, 0.6).addScaledVector(jobb, 0.12).add(new THREE.Vector3(0, -0.06, 0));
        this._sugar(dt, p0, dir, 'en', S);
        if (S.tart <= 0) { this._szifonKi(); S.ki = true; S.toltT = E.toltes; this.hangok.play('fuj', null); this.J.uzen?.('Kifogyott a patron. Pár másodperc, és újratöltöd.'); }
      }
    } else if (!S.ki && S.tart < E.tartaly) S.tart = Math.min(E.tartaly, S.tart + dt * 0.25);
    // a társak sugara (az irányt a pozíciócsomagjuk nézése adja)
    for (const [id, A] of this.taviSzifon) {
      const t = this._tars(id), q = this.coop?.jatekosPoz?.(id);
      if (!A.be || !t || !q) { if (!A.be) this.taviSzifon.delete(id); continue; }
      const dir = new THREE.Vector3(-Math.sin(q.yaw) * Math.cos(q.pitch), Math.sin(q.pitch), -Math.cos(q.yaw) * Math.cos(q.pitch));
      const p0 = new THREE.Vector3(t.obj.position.x, t.obj.position.y + 1.35, t.obj.position.z).addScaledVector(dir, 0.5);
      A.t = (A.t || 0) + dt; if (A.t > 8) { this.taviSzifon.delete(id); continue; }   // elveszett „ki”: 8 mp után magától leáll
      this._sugar(dt, p0, dir, id, A);
    }
  }

  // ================================================================ coop
  _taviEsemeny(e) {
    const ki = e.ki;
    if (e.m === 'dob' && Array.isArray(e.p) && Array.isArray(e.v) && ['csuzli', 'tojas', 'petarda', 'dara'].includes(e.f)) {
      this._dob(e.f, new THREE.Vector3(...e.p), new THREE.Vector3(...e.v), ki, e.s | 0);
    } else if (e.m === 'szifon') {
      if (e.be) this.taviSzifon.set(ki, { be: true, tesztT: 0, hangT: 0 }); else { const A = this.taviSzifon.get(ki); if (A) A.be = false; }
    } else if (e.m === 'eltalalt') {
      // a célpont jelzi: őt találták el (a dobó és a többiek is látják a nevét)
      const b = this._nev(ki);
      if (e.f === 'papucs') this.J.uzen?.(TARS.papucs(b));
      else if (TARS[e.f]) this.J.uzen?.(TARS[e.f](b, e.tole === this.coop?.te ? 'te' : this._nev(e.tole)));
      if (e.tole === this.coop?.te) this.stat.jatekosTalalat += 0;   // a találatot a látvány már számolta
    } else if (e.m === 'rendor') {
      this.J.uzen?.(TARS.rendor(this._nev(ki)));
      this._pocsai(() => { const t = this._tars(ki); return t?.obj?.visible ? t.obj.position : null; }, false, e.f);
    }
  }

  // ================================================================ botrány és következmény
  _botrany(pont, fajta, p) {
    if (!pont) return;
    this.botrany += pont; this.aznapi[fajta] = (this.aznapi[fajta] || 0) + pont;
    if (!this.tanuVolt && this.botrany >= CSH.botranyTanu) {
      // a legközelebbi, meg nem sértett lakó telefonál
      const t = this.lakok.korul(p.x, p.z, 26).find(k => !k.F.r && !k.F.rendor && !k.F.hiv);
      if (t) { this.tanuVolt = true; this.lakok.reagal(t.F, 'tanu', p); this.J.uzen?.('Valaki már telefonál. A falu beszél rólad.'); }
    }
    if (this.botrany >= CSH.botranyRendor && !this.lakok.rendorok.length) {
      this.botrany = 0; this.tanuVolt = false; this.stat.rendor++;
      const fo = Object.entries(this.aznapi).sort((a, b) => b[1] - a[1])[0]?.[0] || 'tojas';
      this._kuld({ m: 'rendor', f: fo });
      this._pocsai(() => this.J.jatekosPoz?.() || this.jatekos.pos, true, fo);
      this.J.mokas?.csiny('pocsai', {});
    }
  }
  /** Pocsai kijön a tetteshez; sajat: hozzám. A gyanút a host (egyjátékosban a saját sim) írja. */
  _pocsai(cel, sajat, fo) {
    const J = this.J;
    this.lakok.rendorJon(cel, {
      kesz: ok => {
        if (sajat) J.felirat?.(POCSAI.felirat, POCSAI.feliratSzoveg, 4.5);
        // a hatóság jobban figyel: gyanú a tettes környékén (a sim állapota: csak a hoston / egyjátékosban)
        const Ev = this.coop ? (this.coop.szerep === 'host' ? this.coop.Ev : null) : J.E;
        const c = cel() || this.jatekos.pos, reg = regioNal(c.x, c.z)?.id || 'tanya';
        try { Ev?.addSuspicion?.(reg, CSH.gyanuPocsai, 'garazdasag'); } catch (e) { console.warn('[csiny] gyanú:', e.message); }
        // másnap a Hírmondóban
        try { const TS = J.T?.TS, nap = (J.E?.day?.() ?? 0) + 1; if (TS?.hirSor && !TS.hirSor.some(h => h.csiny && h.nap === nap)) TS.hirSor.push({ nap, cim: HIR[fo] || HIR.rendor, csiny: true }); } catch (e) { /* */ }
      },
    });
  }

  // ================================================================ képkocka
  update(dt) {
    if (this.J.mod !== 'jatek') return;
    const p = this.J.jatekosPoz?.() || this.jatekos.pos;
    for (const L of this.lovedekek) if (!L.kesz) this._lovedekUpdate(L, dt);
    if (this.lovedekek.some(L => L.kesz)) this.lovedekek = this.lovedekek.filter(L => !L.kesz);
    this._szifonUpdate(dt);
    this.lakok.update(dt, this.J.jarmuvek?.vezet ? null : p);
    this.tyukok.update(dt);
    this._papucsUpdate(dt, p);
    // bűz: a felhőben álló lakó elfordul és odébb megy; ha a saját felhőmben állok, zöldül a kép
    this._buzT -= dt;
    if (this._buzT <= 0) {
      this._buzT = 0.5;
      let benne = false;
      for (const f of this.hat.felhok) {
        if (f.t > f.mp - 1) continue;
        for (const { F } of this.lakok.korul(f.p.x, f.p.z, f.r + 0.9)) if (!F.r && F.obj !== f.obj) this.lakok.reagal(F, 'buz', { x: f.p.x, z: f.p.z });
        if (Math.hypot(f.p.x - p.x, f.p.z - p.z) < f.r) { this.hat.kep.buz(1.5); benne = true; }
      }
      // belépéskor (és a bűzben 6 mp-enként újra): „fúj” — hang és felirat
      if (benne && (!this._benne || (this._fujT -= 0.5) <= 0)) { this._undor(); }
      this._benne = benne;
    }
    // a tyúkok közt lassabban mész
    if (this._tyukonT > 0) { this._tyukonT -= dt; if (this.tyukok.korul(p.x, p.z, 1.3) >= 2) { this.jatekos.vel.x *= 1 - Math.min(1, dt * 4); this.jatekos.vel.z *= 1 - Math.min(1, dt * 4); } }
    this.botrany = Math.max(0, this.botrany - dt * CSH.botranyLecseng);
    if (this.botrany < 1) this.tanuVolt = false;
    this.hat.update(dt);
  }
  /** Próbakampó: állapot. */
  allapot() {
    return { kezben: this.kezben(), lovedek: this.lovedekek.length, botrany: +this.botrany.toFixed(2), tyuk: this.tyukok.csapatok.reduce((n, c) => n + c.lista.length, 0),
      felho: this.hat.felhok.length, folt: this.hat.foltok.length, szifon: { le: this.szifon.le, tart: +this.szifon.tart.toFixed(2), ki: this.szifon.ki },
      hang: this.hangok.szol, ...this.stat, lakok: this.lakok.allapot() };
  }
  dispose() { this._le?.(); this.hat.dispose(); this.tyukok.dispose(); this.lakok.dispose(); for (const L of this.lovedekek) this._torolL(L); }
}
const _c = new THREE.Color();
const V0 = (J, x, z) => J.V.talaj(x, z);
