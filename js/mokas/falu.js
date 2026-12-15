// Kisüsti — falusi véletlen események (2026-11-28): maguktól történnek a játékos közelében, a szeme előtt, és a
// játékos beleszólhat (E: felsegíted, felrázod), a csínnyel is (a figurák a csíny lakói közé tartoznak).
//   szomszed   — a szomszédasszony átkiabál (a Hivatalról, a pálinkáról)
//   reszeg     — Sanyi a kút mellett: dalol, csuklik, elalszik, horkol; E: felrázod → titkot súg, és egy kupica árát
//   postas     — Józsi postás biciklivel jön, kátyúba hajt, átrepül a kormányon, a levelek szétszállnak; E: felsegíted
//   bemondo    — a községi hangosbemondó közleménye (a Hivatal logikája)
//   tyukroham  — a szomszéd tyúkjai átszöknek, és rád vetik magukat
// Ütemezés: az első játékperc után, aztán 45–80 mp-enként egy, a játékmódban (nincs menü, átvezető, intro).
import * as THREE from 'three';
import { szereplo, betoltve } from '../szereplok/szereplo.js';
import { bicikli } from '../../models/jarmuvek/bicikli.js';
import { vel, SZOMSZED, RESZEG, POSTAS, BEMONDO, TYUKROHAM } from './szovegek.js';
import { Beszed } from '../beszed.js';
// Szinkron (2026-11-28): a figura sora a saját hangján szól (game/audio/beszed/mokas_*.ogg, tools/hang_tts.py); a dal (♪)
// és a horkolás hang nélküli buborék. A buborék legalább addig marad, amíg a sor szól.
const szolhat = J => J?.bsz?.hangMod !== 'ki';

export const FH = {
  elso: 40,              // mp játék után az első esemény
  min: 45, max: 80,      // a következőig
  hutes: { szomszed: 150, reszeg: 240, postas: 200, bemondo: 170, tyukroham: 260 },   // ugyanaz az esemény ennyi mp-ig nem jön újra
  kut: [-11, 3],         // a tanya kútja
};
const rnd = (a, b) => a + Math.random() * (b - a);
const _f = new THREE.Vector3();

// ------------------------------------------------------------------ közös: hely, figura, mozgás
class Alap {
  constructor(F) { this.F = F; this.J = F.J; this.M = F.M; this.t = 0; this.figurak = []; this.objok = []; }
  get P() { return this.J.jatekosPoz(); }
  talaj(x, z) { return this.J.V?.talaj ? this.J.V.talaj(x, z) : 0; }
  szabadHely(x, z, r = 0.5) {
    const V = this.J.V;
    if (V?.utk?.inside?.(x, z, r)) return false;
    if (V?.vizben?.(x, z)) return false;
    return Math.abs(this.talaj(x, z) - this.talaj(this.P.x, this.P.z)) < 2.2;
  }
  /** A játékos előtti szabad pont (a nézés ±szog fokon belül, dMin..dMax m). */
  hely(dMin, dMax, szog = 65) {
    this.J.camera.getWorldDirection(_f); const yaw = Math.atan2(_f.x, _f.z), P = this.P;
    for (let k = 0; k < 30; k++) {
      const a = yaw + THREE.MathUtils.degToRad(rnd(-szog, szog)), d = rnd(dMin, dMax);
      const x = P.x + Math.sin(a) * d, z = P.z + Math.cos(a) * d;
      if (this.szabadHely(x, z, 0.6)) return { x, z };
    }
    return null;
  }
  figura(spec) {
    const sz = szereplo(spec); sz.obj.name = 'mokas:' + (spec.nev || 'figura');
    this.J.scene.add(sz.obj); this.figurak.push(sz); return sz;
  }
  tegyLe(sz, x, z) { sz.obj.position.set(x, this.talaj(x, z), z); }
  /** A figura a pont felé lép (seb m/s); true, ha odaért. */
  lep(sz, x, z, seb, dt, anim = 'setal') {
    const o = sz.obj.position, dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
    if (d < 0.2) return true;
    const s = Math.min(d, seb * dt); o.x += dx / d * s; o.z += dz / d * s; o.y = this.talaj(o.x, o.z);
    sz.obj.rotation.y = Math.atan2(dx, dz);
    if (sz.aktNev !== anim) sz.anim(anim, { sebesseg: anim === 'setal' ? seb / 1.1 : 1 });
    return false;
  }
  fordul(sz, x, z) { const o = sz.obj.position; sz.obj.rotation.y = Math.atan2(x - o.x, z - o.z); }
  /** Közel van-e a játékos (m) és gyalog. */
  kozel(sz, r) { if (this.J.jarmuvek?.vezet) return false; const o = sz.obj.position, P = this.P; return Math.hypot(o.x - P.x, o.z - P.z) < r; }
  tav(sz) { const o = sz.obj.position, P = this.P; return Math.hypot(o.x - P.x, o.z - P.z); }
  /** Lezárt-e a figura a csíny reakciója miatt (akkor nem mozgatjuk). */
  csinyben(sz) { return (sz._csZar || 0) > performance.now(); }
  bub(sz, s, mp = 2.8, cls = '') {
    const B = Beszed.kozos, h = this.constructor.HANG;
    if (B && h && szolhat(this.J)) { B.mond(h, s, { csatorna: 'mokas', vol: 0.85 }); mp = Math.max(mp, B.hossz(h, s) + 0.3); }
    return this.M.buborek(sz.obj, s, mp, cls);
  }
  frissit(dt) { for (const sz of this.figurak) sz.update(dt); }
  torol() {
    for (const sz of this.figurak) { try { sz.kerekparra?.(null); sz.dispose(); } catch (e) { sz.obj.removeFromParent(); } }
    for (const o of this.objok) o.removeFromParent();
    this.figurak = []; this.objok = [];
  }
}

// ------------------------------------------------------------------ a szomszéd átkiabál
class Szomszed extends Alap {
  static HANG = 'mokas_szomszed';
  indit() {
    const h = this.hely(9, 15, 55); if (!h) return false;
    this.sz = this.figura({ nem: 'n', kor: 'idos', alkat: 'testes', ruha: 'otthonka', haj: 'konty', seed: 7311, nev: 'szomszed' });
    this.tegyLe(this.sz, h.x, h.z); this.fordul(this.sz, this.P.x, this.P.z);
    this.sor = vel(SZOMSZED); this.i = 0; this.kovT = 0.4;
    this.sz.anim('integet'); this.M.log('esemeny:szomszed');
    return true;
  }
  update(dt) {
    this.t += dt; this.frissit(dt);
    const sz = this.sz; if (!this.csinyben(sz)) { if (this.i <= this.sor.length) this.fordul(sz, this.P.x, this.P.z); sz.nez?.(this.J.camera.position); }
    this.kovT -= dt;
    if (this.i < this.sor.length && this.kovT <= 0) {
      this.bub(sz, this.sor[this.i], 2.6, 'mk-kiabal');
      if (!this.csinyben(sz)) sz.anim(this.i === 0 ? 'integet' : 'gesztikulal');
      this.i++; this.kovT = 2.7;
    } else if (this.i >= this.sor.length && this.kovT <= 0) {
      // elmegy: hátat fordít, és eltűnik a szemed elől
      if (!this.el) { const o = sz.obj.position, dx = o.x - this.P.x, dz = o.z - this.P.z, d = Math.hypot(dx, dz) || 1; this.el = { x: o.x + dx / d * 14, z: o.z + dz / d * 14 }; }
      if (!this.csinyben(sz) && this.lep(sz, this.el.x, this.el.z, 1.2, dt)) return false;
    }
    return this.t < 30;
  }
}

// ------------------------------------------------------------------ részeg a kút mellett
class Reszeg extends Alap {
  static HANG = 'mokas_reszeg';
  indit() {
    const P = this.P, [kx, kz] = FH.kut;
    let h = null;
    // a kút csak akkor, ha a játékos látja is (2026-11-28, bemutató: a háta mögött dalolt, senki nem látta)
    this.J.camera.getWorldDirection(_f); const lat = Math.abs(((Math.atan2(kx - P.x, kz - P.z) - Math.atan2(_f.x, _f.z) + 9.42) % 6.283) - 3.14) < 1.1;
    if (lat && Math.hypot(P.x - kx, P.z - kz) < 16) { for (let k = 0; k < 12 && !h; k++) { const a = Math.random() * 6.28, x = kx + Math.cos(a) * 1.6, z = kz + Math.sin(a) * 1.6; if (this.szabadHely(x, z, 0.35)) h = { x, z }; } }
    if (!h) h = this.hely(7, 12, 50);
    if (!h) return false;
    this.cel = h;
    // a széléről tántorog be: 6 m-ről
    const a = Math.atan2(h.x - P.x, h.z - P.z) + rnd(1.2, 1.9) * (Math.random() < 0.5 ? -1 : 1);
    let s = { x: h.x + Math.sin(a) * 6, z: h.z + Math.cos(a) * 6 }; if (!this.szabadHely(s.x, s.z, 0.4)) s = { x: h.x + 0.5, z: h.z + 0.5 };
    this.sz = this.figura({ nem: 'f', kor: 'idos', alkat: 'testes', ruha: 'kantaros', haj: 'oldalt', bajusz: 'konya', kalap: 'svajci', seed: 9127, szinek: { felso: 0x8a6a4a }, nev: 'reszeg' });
    this.tegyLe(this.sz, s.x, s.z);
    this.fazis = 'jon'; this.fT = 0; this.csukT = 1.5; this.bub(this.sz, vel(RESZEG.jon), 3); this.dol = 0;
    this.M.log('esemeny:reszeg');
    return true;
  }
  _fazis(f) { this.fazis = f; this.fT = 0; }
  update(dt) {
    this.t += dt; this.fT += dt; this.frissit(dt);
    const sz = this.sz, o = sz.obj, cs = this.csinyben(sz), H = this.M.hangok, pos = { x: o.position.x, y: o.position.y + 1.5, z: o.position.z };
    if (this.fazis !== 'alszik' && this.fazis !== 'dol') {
      o.rotation.z = Math.sin(this.t * 1.7) * 0.11; o.rotation.x = Math.sin(this.t * 1.1 + 1) * 0.06;   // dülöngél
      this.csukT -= dt; if (this.csukT <= 0) { this.csukT = rnd(1.8, 3.4); H.play('csuklik', pos); }
    }
    if (this.fazis === 'jon') {
      const w = Math.sin(this.t * 2.3) * 0.7;   // cikcakk
      if (cs || this.lep(sz, this.cel.x + w * 0.3, this.cel.z, 0.9, dt) || this.fT > 9) { this._fazis('enekel'); sz.anim('tancol', { sebesseg: 0.55 }); this.bub(sz, vel(RESZEG.enekel), 4.2, 'mk-enek'); }
    } else if (this.fazis === 'enekel') {
      if (!cs) this.fordul(sz, this.P.x, this.P.z);
      if (this.fT > 4.5 && !this._enek2) { this._enek2 = true; this.bub(sz, vel(RESZEG.enekel), 3.6, 'mk-enek'); }
      if (this.fT > 8.5) { this._fazis('dol'); sz.anim('all'); H.play('csuszas', pos, { vol: 0.6 }); }
    } else if (this.fazis === 'dol') {
      this.dol = Math.min(1, this.fT / 0.55); o.rotation.x = -Math.PI / 2 * this.dol * this.dol; o.rotation.z = 0;
      o.position.y = this.talaj(o.position.x, o.position.z) + 0.12 * this.dol;
      if (this.dol >= 1) { H.play('puff', pos); this.M.pop('ZUTTY!', { pos, meret: 34, szin: 'feher', mp: 1 }); this._fazis('alszik'); this.horkT = 0.8; }
    } else if (this.fazis === 'alszik') {
      this.horkT -= dt; if (this.horkT <= 0) { this.horkT = 3.6; H.play('horkol', pos); if (Math.random() < 0.6) this.bub(sz, vel(RESZEG.alszik), 2.4); }
      if (this.kozel(sz, 2.6)) this.M.promptKer({ szoveg: 'Felrázod Sanyit', fn: () => this._ebred(true) });
      if (this.fT > 34) this._ebred(false);
      if (cs) this._ebred(false);   // ha eltalálták, felriad
    } else if (this.fazis === 'ebred') {
      const k = 1 - Math.min(1, this.fT / 0.6); o.rotation.x = -Math.PI / 2 * k; o.position.y = this.talaj(o.position.x, o.position.z) + 0.12 * k;
      if (this.fT > 0.6 && !this._szolt) { this._szolt = true; sz.anim('szid'); this.bub(sz, vel(RESZEG.ebred), 2.8); }
      if (this.fT > 3.4 && this.segitett && !this._hala) { this._hala = true; sz.anim('beszel'); this.bub(sz, vel(RESZEG.hala), 5.5); this.M.kihivas.kesz('ebreszt'); }
      if (this.fT > (this.segitett ? 9.5 : 4)) { this._fazis('megy'); const a = Math.random() * 6.28; this.el = { x: o.position.x + Math.cos(a) * 16, z: o.position.z + Math.sin(a) * 16 }; }
    } else if (this.fazis === 'megy') {
      if (!cs && this.lep(sz, this.el.x, this.el.z, 0.9, dt)) return false;
      if (this.fT > 16 && this.tav(sz) > 12) return false;
    }
    return this.t < 75;
  }
  _ebred(segitett) {
    if (this.fazis !== 'alszik') return;
    this.segitett = segitett; this._fazis('ebred');
    if (segitett) { this.M.hangok.play('boing'); this.M.pop('ÉBRESZTŐ!', { pos: { x: this.sz.obj.position.x, y: this.sz.obj.position.y + 0.8, z: this.sz.obj.position.z }, meret: 38, mp: 1.1 }); }
  }
}

// ------------------------------------------------------------------ Józsi postás és a kátyú
class Postas extends Alap {
  static HANG = 'mokas_postas';
  indit() {
    if (this.J.jarmuvek?.vezet) return false;
    // egyenes pálya a játékos előtt, keresztben: a bukás a hozzá legközelebbi pontján (8–12 m-re tőle)
    this.J.camera.getWorldDirection(_f); const yaw = Math.atan2(_f.x, _f.z), P = this.P;
    // 2026-11-28: 34 m egyenes szabad pálya a tanyán ritka (a 30 perces végigjátszásban egyszer sem jött): 40 próba, ±50°, 16 m nekifutás
    for (let k = 0; k < 40; k++) {
      const a = yaw + THREE.MathUtils.degToRad(rnd(-50, 50)), d = rnd(7, 13);
      const C = { x: P.x + Math.sin(a) * d, z: P.z + Math.cos(a) * d };
      const irany = a + Math.PI / 2 * (Math.random() < 0.5 ? 1 : -1), ux = Math.sin(irany), uz = Math.cos(irany);
      let jo = true;
      for (let s = -16; s <= 12 && jo; s += 1.5) if (!this.szabadHely(C.x + ux * s, C.z + uz * s, 0.7)) jo = false;
      if (!jo) continue;
      this.C = C; this.u = { x: ux, z: uz }; this.s = -16; break;
    }
    if (!this.C) return false;
    const m = this.m = bicikli();
    const G = this.G = new THREE.Group(); G.name = 'mokas:postas-bicikli'; G.add(m.test); this.J.scene.add(G); this.objok.push(G);
    m.test.traverse(x => { if (x.isMesh) x.castShadow = true; });
    const sz = this.sz = this.figura({ nem: 'f', kor: 'kozep', alkat: 'atlag', ruha: 'ing', haj: 'rovid', bajusz: 'kefe', kalap: 'svajci', seed: 5150, szinek: { felso: 0x3f5f8a, also: 0x2a3448, kalap: 0x2a3448 }, nev: 'postas' });
    m.test.add(sz.obj); sz.obj.position.set(m.ules[0], m.ules[1] - 0.47, m.ules[2] - 0.05 + 0.24); sz.anim('vezet');
    this.v = { m, test: m.test, pedal: 0, seb: 5.2, korm: 0 }; sz.kerekparra?.(this.v);
    this.fazis = 'jon'; this.fT = 0; this.seb = 5.2; this._hely();
    this.bub(sz, vel(POSTAS.jon), 2.4);
    this.M.log('esemeny:postas');
    return true;
  }
  _hely() {
    const x = this.C.x + this.u.x * this.s, z = this.C.z + this.u.z * this.s;
    this.G.position.set(x, this.talaj(x, z), z); this.G.rotation.y = Math.atan2(this.u.x, this.u.z);
  }
  _fazis(f) { this.fazis = f; this.fT = 0; }
  update(dt) {
    this.t += dt; this.fT += dt; this.frissit(dt);
    const sz = this.sz, m = this.m, H = this.M.hangok;
    if (this.fazis === 'jon') {
      this.s += this.seb * dt; this._hely();
      this.v.pedal += this.seb * dt / 0.9; if (m.hajto) m.hajto.rotation.x = this.v.pedal;
      for (const k of m.kerekek) k.w.rotation.x += this.seb * dt / k.r;
      if (!this._csengo && this.s > -14) { this._csengo = true; this.J.hang?.play?.('bicikli_csengo', { pos: [this.G.position.x, 1, this.G.position.z] }); }
      if (this.s >= 0) this._bukik();
      if (this.t > 12) this._bukik();
    } else if (this.fazis === 'repul') {
      const o = sz.obj, F = this.fl;
      F.vy -= 9.8 * dt; o.position.x += F.vx * dt; o.position.z += F.vz * dt; o.position.y += F.vy * dt;
      o.rotation.x = Math.min(Math.PI / 2, o.rotation.x + 5.2 * dt);
      const ty = this.talaj(o.position.x, o.position.z);
      if (o.position.y <= ty + 0.1 && F.vy < 0) {
        o.position.y = ty + 0.1; o.rotation.x = Math.PI / 2; this._fazis('fekszik');
        const p = { x: o.position.x, y: ty + 0.3, z: o.position.z };
        H.play('puff', p); H.play('papir', p); this.J.razas?.(this.tav(sz) < 14 ? 0.35 : 0.1);
        this.J.csiny?.hat?.froccs(new THREE.Vector3(p.x, p.y + 0.4, p.z), 34, 0xf4f0e2, 3.2, { fel: 3.4, mp: 2.6, grav: 0.22 });
        this.M.pop(vel(POSTAS.esik), { pos: { x: p.x, y: p.y + 1, z: p.z }, meret: 44, szin: 'piros', mp: 1.3 });
      }
    } else if (this.fazis === 'fekszik') {
      if (this.fT > 1.4 && !this._f1) { this._f1 = true; this.bub(sz, vel(POSTAS.fekszik), 3.4); }
      if (this.kozel(sz, 3)) this.M.promptKer({ szoveg: 'Felsegíted Józsit', fn: () => this._fel(true) });
      if (this.fT > 22 || this.csinyben(sz)) this._fel(false);
    } else if (this.fazis === 'feláll') {
      const o = sz.obj, k = 1 - Math.min(1, this.fT / 0.7); o.rotation.x = Math.PI / 2 * k; o.position.y = this.talaj(o.position.x, o.position.z) + 0.1 * k;
      if (this.fT > 0.8 && !this._f2) { this._f2 = true; this.fordul(sz, this.P.x, this.P.z); sz.anim(this.segitett ? 'beszel' : 'szid'); this.bub(sz, this.segitett ? vel(POSTAS.felall) : vel(POSTAS.maga), 3.4); }
      if (this.segitett && this.fT > 3.6 && !this._lev) { this._lev = true; sz.anim('atad'); this._level(); }
      if (this.fT > (this.segitett ? 6 : 4)) {
        // a biciklit talpra állítja, és tolja tovább
        this.m.test.rotation.z = 0; this._fazis('tol'); sz.anim('tol', { sebesseg: 0.9 });
      }
    } else if (this.fazis === 'tol') {
      const o = sz.obj, ux = this.u.x, uz = this.u.z;
      this.s += 1.1 * dt; this._hely();
      const bx = this.G.position.x - ux * 0.9 + uz * 0.35, bz = this.G.position.z - uz * 0.9 - ux * 0.35;
      o.position.set(bx, this.talaj(bx, bz), bz); o.rotation.y = Math.atan2(ux, uz);
      for (const k of m.kerekek) k.w.rotation.x += 1.1 * dt / k.r;
      if (this.fT > 14 || this.s > 12 || (this.fT > 5 && this.tav(sz) > 22)) return false;
    }
    if (this.fazis === 'repul' || this.fazis === 'fekszik' || this.fazis === 'feláll') {
      // a feldőlt bicikli
      this.m.test.rotation.z = Math.min(1.45, this.m.test.rotation.z + dt * 4);
      this.m.test.position.y = 0.05;
    }
    return this.t < 70;
  }
  _bukik() {
    const sz = this.sz, wp = sz.obj.getWorldPosition(new THREE.Vector3()), wy = this.G.rotation.y;
    sz.kerekparra?.(null); this.J.scene.add(sz.obj); sz.obj.position.copy(wp); sz.obj.rotation.set(0, wy, 0); sz.anim('ijedt');
    this.fl = { vx: this.u.x * 4.2, vz: this.u.z * 4.2, vy: 3.4 };
    this.M.hangok.play('csuszas', { x: wp.x, y: wp.y + 1, z: wp.z });
    this.M.hangok.play('koppan', { x: wp.x, y: wp.y, z: wp.z });
    this._fazis('repul');
  }
  _fel(segitett) {
    if (this.fazis !== 'fekszik') return;
    this.segitett = segitett; this._fazis('feláll'); this.sz.anim('feláll');
    if (segitett) { this.M.hangok.play('pop', null, { f: 600 }); this.M.kihivas.kesz('felsegit'); }
  }
  _level() {
    const sz = vel(POSTAS.level);
    this.M.hangok.play('papir');
    this.J.ui?.hud?.toast?.(`<div><div class="ku-t-cim">Levél a Hivataltól</div><div class="ku-t-szov">${sz}</div></div>`, 'kuld', 7500);
    this.M.log('level');
  }
}

// ------------------------------------------------------------------ hangosbemondó
class Bemondo extends Alap {
  indit() {
    const F = this.F; F._bem = (F._bem ?? Math.floor(Math.random() * BEMONDO.length)) + 1;
    const sz = BEMONDO[F._bem % BEMONDO.length];
    const T = this.J.V?.anchors?.torony?.position;
    this.M.hangok.play('hangszoro', T ? { x: T.x, y: 12, z: T.z } : null, { vol: T ? 1.6 : 0.6 });
    setTimeout(() => {
      const B = Beszed.kozos, szol = B && szolhat(this.J) && B.mond('mokas_bemondo', sz, { csatorna: 'mokas', vol: T ? 0.9 : 0.6 });
      this.M.bemondo(sz, Math.max(10, szol ? B.hossz('mokas_bemondo', sz) + 1 : 0));
    }, 1400);
    this.M.log('esemeny:bemondo');
    return true;
  }
  update(dt) { this.t += dt; return this.t < 12 || !!Beszed.kozos?.szol('mokas'); }
}

// ------------------------------------------------------------------ tyúkroham
class Tyukroham extends Alap {
  indit() {
    const cs = this.J.csiny; if (!cs?.tyukok || this.J.jarmuvek?.vezet) return false;
    cs.tyukok.hiv(() => this.J.jatekosPoz(), (Math.random() * 1e9) | 0, { mp: 8, db: 8 });
    setTimeout(() => this.M.pop('TYÚKROHAM!', { meret: 52, alcim: vel(TYUKROHAM) + ' Fuss!', hang: 'boing', mp: 2 }), 700);
    this.M.log('esemeny:tyukroham');
    return true;
  }
  update(dt) { this.t += dt; return this.t < 10; }
}

const FAJTAK = { szomszed: Szomszed, reszeg: Reszeg, postas: Postas, bemondo: Bemondo, tyukroham: Tyukroham };
const UST_ALATT = new Set(['szomszed', 'bemondo']);   // főzés közben csak a passzívak (a főzés figyelmet kér)

export class FaluEsemenyek {
  constructor(J, M) {
    this.J = J; this.M = M; this.akt = null; this.varT = FH.elso; this.utolso = {}; this.db = 0; this.lista = []; this.ido = 0;
  }
  update(dt) {
    this.ido += dt;
    if (this.akt) {
      let tovabb = false;
      try { tovabb = this.akt.update(dt); } catch (e) { console.warn('mokas esemény', e); }
      if (!tovabb) { this.akt.torol(); this.akt = null; this.varT = rnd(FH.min, FH.max); }
      return;
    }
    const J = this.J;
    if (J.TEST || !this.M.szabad() || !betoltve()) return;
    this.varT -= dt; if (this.varT > 0) return;
    this.indit(null);
  }
  /** Esemény indítása (nev: null → véletlen a lehetségesekből). → true, ha elindult */
  indit(nev) {
    const J = this.J, ust = J.ust?.(), jarmu = !!J.jarmuvek?.vezet;
    const jelolt = nev ? [nev] : Object.keys(FAJTAK).filter(k => (this.ido - (this.utolso[k] ?? -1e9)) > FH.hutes[k] && (!ust || UST_ALATT.has(k)) && (!jarmu || k === 'bemondo'));
    for (const k of jelolt.sort(() => Math.random() - 0.5)) {
      const e = new FAJTAK[k](this);
      let ok = false; try { ok = e.indit(); } catch (err) { console.warn('mokas esemény', k, err); e.torol(); }
      if (ok) { this.akt = e; this.akt.nev = k; this.utolso[k] = this.ido; this.db++; this.lista.push(k); this.M.stat.esemeny++; return true; }
      e.torol();
    }
    this.varT = 8;   // most nem fért ki semmi: hamarosan újra
    return false;
  }
  allapot() { return { akt: this.akt?.nev || null, fazis: this.akt?.fazis || null, db: this.db, lista: this.lista.slice(-10), varT: +this.varT.toFixed(1) }; }
}
