// Kisüsti — emote-rendszer: tánc (3), cigizés (füst, izzó parázs, hamuzás), pálinka (kupica a kézben, koccintás, ha két
// kupicás játékos közel áll; rövid, enyhe részeg-kamera, kikapcsolható), integetés, ujjongás, hőbörgés.
//
//   J.emote = new Emote(J)          // egyszer, a jatek.js-ben
//   J.emote.indit('cigi')            // a kerék választása (null: abbahagyja)
//   J.emote.akcio()                  // bal klikk / RT emote közben: slukk, korty vagy koccintás
//   J.emote.update(dt)               // frame-enként, a társ-figurák (J.kj.update) után
//   J.emote.kamera(dt)               // frame-enként, a kamera beállítása után (részeg-hatás)
//   J.emote.allapot()                // tesztkampó
//
// Saját figura: a játékos harmadik személyű teste (jatekos.figura); emote közben a kamera harmadik személybe vált, a
// figura a kamera felé fordul, a végén visszaáll. Coopban minden állapotváltás és akció egy 'em' üzenet (coop/protokoll.js
// EMOTE_UZENET); a többi gép ugyanazt a figurát ugyanígy mozgatja. A koccintás egyetlen üzenet: a küldő és a társ figurája
// mindhárom gépen együtt koccint.
import * as THREE from 'three';
import { EMOTEK, HE, SZOVEG, veletlen } from './emotek.js';
import { cigi, pohar, Fust } from './kellekek.js';
import { retegAlkalmaz } from './tanc.js';
import { Kontroller } from '../ui/v5/bemenet.js';

const EN = 'en';
const AKCIOK = ['slukk', 'korty', 'koccint'];
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
const r2 = v => Math.round(v * 100) / 100;

export class Emote {
  constructor(J) {
    this.J = J;
    this.fust = new Fust(J.scene);
    this.allasok = new Map();     // ki ('en' | coop-id) → {id, t, sz, kellek, n, akcio, akcioT, utolsoAkcio, irany, wisp}
    this.reszeg = 0; this._rt = 0; this._ido = 0;
    this.utolso = null;
    this.K = new Kontroller();
    this._kj = null; this._le = null;
    addEventListener('mousedown', e => {
      if (e.button !== 0 || !document.pointerLockElement || !this.allasok.get(EN)) return;
      if (this.J.ui?.isOpen?.() || this.J.ui?.v5?.nyitva()) return;
      this.akcio();
    });
  }

  // ------------------------------------------------------------ helyi
  /** A saját emote indítása (null: abbahagyja). */
  indit(id) {
    const J = this.J, jt = J.jatekos;
    if (id === 'tap') id = this.allasok.get(EN) ? null : this.utolso;
    if (!id) { this._leallit(EN, true); return true; }
    if (!EMOTEK[id]) return false;
    if (J.mod !== 'jatek' || J.jarmuvek?.vezet || J.I?.ust || J.zarolva || J.buszNyitva) { J.uzen?.('Most nem. Előbb szállj ki, állj fel.', true); return false; }
    if (!jt.figura) jt.csatol?.(J.scene);
    if (!jt.figura) return false;
    this._leallit(EN, false);
    this.utolso = id;
    // kamera harmadik személybe, a figura a kamera felé néz; a kézben tartott tárgy zsebre
    // a cigi első személyben is megy (tulajdonos 2026-11-27: „cigizni is tudjon”): a szál a saját kezedben, a füst előtted
    this._fp = id === 'cigi' && jt.nezet !== 'harmadik' && !!J.kezek;
    if (jt.nezet !== 'harmadik' && !this._fp) { this._elozoNezet = jt.nezet; jt.nezet = 'harmadik'; } else this._elozoNezet = null;
    // a figura a 4 m-en belüli legközelebbi társ felé fordul (társas), különben a kamera felé
    jt.figYaw = jt.yaw;
    let tav = 4;
    for (const [, t] of this.J.kj?.tarsak || []) {
      if (!t.obj.visible) continue;
      const d = Math.hypot(t.obj.position.x - jt.pos.x, t.obj.position.z - jt.pos.z);
      if (d < tav) { tav = d; jt.figYaw = Math.atan2(t.obj.position.x - jt.pos.x, t.obj.position.z - jt.pos.z); }
    }
    if (J.kezek?.targyId && !this._kezben) { this._kezben = J.kezek.targyId; J.kezek.kezbe(null); }
    const a = this._alkalmaz(EN, id, jt.figura);
    a.irany = jt.figYaw;
    if (this._fp) { J.kezek.kezbe('cigi'); a.fp = J.kezek.targyObj; Object.assign(a.fp.userData.cigi, { hossz: 1, hamu: 0, izzas: 0.35 }); }
    if (EMOTEK[id].fajta === 'kellek') J.uzen?.(veletlen(id === 'cigi' ? SZOVEG.cigiKezd : SZOVEG.paliKezd));
    this._kuld({ e: id, f: r2(a.irany) });
    return true;
  }
  /** Bal klikk / RT emote közben. */
  akcio() {
    const a = this.allasok.get(EN); if (!a || a.akcio) return false;
    const E = EMOTEK[a.id];
    if (E.fajta !== 'kellek') return false;
    if (a.id === 'cigi') { this._akcio(EN, 'slukk'); if (a.fp) this.J.kezek?.hasznal(); this._kuld({ e: a.id, a: 'slukk' }); return true; }
    const tars = this._koccintTars();
    if (tars) {
      const f = this._fele(EN, tars);
      this._akcio(EN, 'koccint', tars, f);
      this._kuld({ e: a.id, a: 'koccint', c: tars, f: r2(f) });
    } else { this._akcio(EN, 'korty'); this._kuld({ e: a.id, a: 'korty' }); }
    return true;
  }
  /** A legközelebbi kupicás társ HE.koccintTav-on belül (coop-id), vagy null. */
  _koccintTars() {
    const J = this.J, p = J.jatekos.pos; let best = null, bd = HE.koccintTav;
    for (const [ki, a] of this.allasok) {
      if (ki === EN || a.id !== 'pali' || a.akcio) continue;
      const o = J.kj?.tarsak.get(ki)?.obj; if (!o?.visible) continue;
      const d = Math.hypot(o.position.x - p.x, o.position.z - p.z);
      if (d < bd) { bd = d; best = ki; }
    }
    return best;
  }
  _kuld(o) {
    const c = this.J.kj?.coop;
    if (!c || c.allapot === 'vege' || !c.emote) return;
    try { c.emote(o); } catch (e) { console.error('[emote]', e); }
  }

  // ------------------------------------------------------------ közös (helyi és társ)
  _figura(ki) { return ki === EN ? this.J.jatekos.figura : this.J.kj?.tarsak.get(ki)?.sz || null; }
  /** Egy figura-állapot felépítése: animáció, kellék. */
  _alkalmaz(ki, id, sz) {
    const E = EMOTEK[id];
    const a = { id, t: 0, sz, kellek: null, n: 0, akcio: null, akcioT: 0, utolsoAkcio: 0, irany: null, wisp: 0, w: 0 };
    this.allasok.set(ki, a);
    if (!sz) return a;
    this._foltoz(sz);
    if (E.klip) sz.anim(E.klip, { ujra: true });
    else sz.anim(E.alap || 'all');
    // a kellékek kissé nagyobbak a valódinál: harmadik személyből, 3 m-ről is olvashatók legyenek
    if (E.kellek === 'cigi') { a.kellek = sz.fog(cigi(), 'R', { poz: [0.0, -0.075, 0.035], rot: [1.35, 0, 0] }); a.kellek.scale.setScalar(1.8); }
    if (E.kellek === 'pohar') { a.kellek = sz.fog(pohar(), 'R', { poz: [0.0, -0.08, 0.04], rot: [0, 0, 0] }); a.kellek.scale.setScalar(3.2); a.kellek.userData.szint(1); }
    if (E.fajta === 'egyszeri') a.vege = E.ido || sz.S.klipek[E.klip]?.duration || 2;
    return a;
  }
  /** Az egyszeri klipeket (iszik, koccint, integet) a halad() ne vágja el állva (a KozosJatek és a kameraTP minden frame-ben hívja). */
  _foltoz(sz) {
    if (sz._emoteFolt) return;
    sz._emoteFolt = true;
    const eredeti = sz.halad.bind(sz);
    sz.halad = v => (sz._emoteEgyszeri && v < HE.tancMozgas ? true : eredeti(v));
  }
  _leallit(ki, kuld) {
    const a = this.allasok.get(ki);
    if (!a) return;
    this.allasok.delete(ki);
    const sz = a.sz;
    if (sz) {
      sz._emoteEgyszeri = false;
      if (a.kellek) sz.elenged('R');
      if (sz.aktNev !== 'setal' && sz.aktNev !== 'fut') sz.anim('all');
      else sz.alap = 'all';
    }
    if (ki === EN) {
      const J = this.J, jt = J.jatekos;
      if (this._fp) { this._fp = false; if (J.kezek?.targyId === 'cigi') J.kezek.kezbe(null); }
      if (this._elozoNezet && jt.nezet === 'harmadik') jt.nezet = this._elozoNezet;
      this._elozoNezet = null;
      if (this._kezben) { J.kezek?.kezbe(this._kezben); this._kezben = null; }
      if (kuld) this._kuld({ e: null });
    }
  }
  /** A `ki` figurájából a `kihez` figurája felé mutató yaw. */
  _fele(ki, kihez) {
    const a = this._figura(ki)?.obj, b = this._figura(kihez)?.obj;
    if (!a || !b) return 0;
    return Math.atan2(b.position.x - a.position.x, b.position.z - a.position.z);
  }
  /** Akció indítása egy figurán (slukk, korty, koccint). */
  _akcio(ki, nev, tars = null, irany = null) {
    const a = this.allasok.get(ki); if (!a || !a.sz) return;
    a.akcio = nev; a.akcioT = 0; a.utolsoAkcio = 0; a.tars = tars;
    a.sz._emoteEgyszeri = true;
    a.sz.anim(nev === 'koccint' ? 'koccint' : 'iszik', { ujra: true, utana: 'all' });
    if (nev === 'koccint') {
      if (irany != null) a.irany = irany;
      const b = this.allasok.get(tars === this.J.kj?.coop?.te ? EN : tars);
      if (b && b.sz && !b.akcio) {
        b.akcio = 'koccint'; b.akcioT = 0; b.utolsoAkcio = 0; b.tars = ki;
        b.sz._emoteEgyszeri = true; b.sz.anim('koccint', { ujra: true, utana: 'all' });
        b.irany = (a.irany ?? 0) + Math.PI;
        if (b === this.allasok.get(EN)) this.J.jatekos.figYaw = b.irany;
      }
      if (ki === EN) this.J.jatekos.figYaw = a.irany;
    }
  }

  // ------------------------------------------------------------ coop bejövő
  _esemeny(e) {
    if (e.type !== 'emote' || !e.ki) return;
    const c = this.J.kj?.coop; if (e.ki === c?.te) return;
    const ki = e.ki, most = this.allasok.get(ki);
    if (!e.e) { this._leallit(ki, false); return; }
    if (!EMOTEK[e.e]) return;
    let a = most;
    if (!a || a.id !== e.e) { this._leallit(ki, false); a = this._alkalmaz(ki, e.e, this._figura(ki)); }
    if (typeof e.f === 'number') a.irany = e.f;
    if (e.a && AKCIOK.includes(e.a)) {
      if (e.a === 'koccint') {
        const tars = e.c === c?.te ? EN : e.c;
        this._akcio(ki, 'koccint', e.c, typeof e.f === 'number' ? e.f : null);
        if (tars === EN && this.allasok.get(EN)?.id === 'pali') this.J.uzen?.(`${this.J.kj?.nevE?.(ki) || 'A társad'} koccintott veled. ${veletlen(SZOVEG.koccint)}`);
      } else this._akcio(ki, e.a);
    }
  }

  // ------------------------------------------------------------ frame
  update(dt) {
    const J = this.J;
    this._ido += dt;
    // a coop-kapcsolat (a KozosJatek a szoba elején jön létre, a végén megszűnik)
    if (J.kj !== this._kj) {
      this._le?.(); this._le = null; this._kj = J.kj || null;
      for (const ki of [...this.allasok.keys()]) if (ki !== EN) this._leallit(ki, false);
      if (this._kj) this._le = this._kj.coop.on(e => this._esemeny(e));
    }
    // kontroller RT emote közben
    this.K.lekerdez(dt);
    const rt = this.K.ravasz[1] > 0.5;
    if (rt && !this._rt && this.allasok.get(EN) && !J.ui?.isOpen?.() && !J.ui?.v5?.nyitva()) this.akcio();
    this._rt = rt;
    // helyi: jármű, üst, modal → vége; táncból kilépés mozgásra
    const en = this.allasok.get(EN);
    if (en) {
      const jt = J.jatekos, hs = Math.hypot(jt.vel.x, jt.vel.z);
      if (J.jarmuvek?.vezet || J.I?.ust || J.mod !== 'jatek') this._leallit(EN, true);
      else if (EMOTEK[en.id].fajta !== 'kellek' && hs > HE.tancMozgas) this._leallit(EN, true);
      else if (en.sz !== jt.figura) { this._leallit(EN, true); }
      else if (hs > HE.tancMozgas) en.irany = null;   // séta a kellékkel: a figura a mozgás irányába néz
      // belső nézetben (V) a kupica az első személyű kézben, karikatúra-méretben (kezek/ 'pohar': ugyanaz a kupica)
      const kz = J.kezek, belso = this.allasok.get(EN)?.id === 'pali' && jt.nezet === 'elso';
      if (kz && belso && kz.targyId !== 'pohar') { kz.kezbe('pohar'); this._kezPohar = true; }
      if (kz && belso && kz.targyObj && !kz.targyObj.userData.emoteNagy) { kz.targyObj.userData.emoteNagy = true; kz.targyObj.scale.multiplyScalar(HE.poharBelso); }
      if (kz && !belso && this._kezPohar) { this._poharVissza(); kz.kezbe(null); this._kezPohar = false; }
    } else if (this._kezPohar) { this._poharVissza(); J.kezek?.kezbe(null); this._kezPohar = false; if (this._kezben) { J.kezek?.kezbe(this._kezben); this._kezben = null; } }
    for (const [ki, a] of [...this.allasok]) {
      // a társ figurája később jött létre / újraépült
      const sz = this._figura(ki);
      if (sz !== a.sz) { if (!sz) continue; const id = a.id; this.allasok.delete(ki); const b = this._alkalmaz(ki, id, sz); b.irany = a.irany; continue; }
      if (!sz) continue;
      this._lep(ki, a, dt);
    }
    this.fust.update(dt);
    // részegség lecseng
    if (this.reszeg > 0) this.reszeg = Math.max(0, this.reszeg - HE.reszegLecseng * dt);
  }
  _lep(ki, a, dt) {
    const E = EMOTEK[a.id], sz = a.sz, helyi = ki === EN;
    a.t += dt; a.w = Math.min(1, a.t / 0.45);
    // fordulás: társnál a beállított irány, ha áll (mozgásban a KozosJatek a haladás irányába fordítja)
    if (!helyi && a.irany != null) {
      const t = this.J.kj?.tarsak.get(ki);
      if (t && t.v < 0.6) { let d = a.irany - sz.obj.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); sz.obj.rotation.y += d * Math.min(1, dt * 8); }
      else if (t && E.fajta === 'kellek') a.irany = null;
    }
    if (helyi && a.akcio === 'koccint' && a.irany != null) this.J.jatekos.figYaw = a.irany;
    // tánc-réteg; kellékkel állva: tartó póz (a pohár / cigi a mellkas előtt)
    if (E.reteg && sz.obj.visible) sz.obj.position.y += retegAlkalmaz(sz, E.reteg, a.t, a.w);
    if (E.fajta === 'kellek' && sz.obj.visible) {
      a.tartW = Math.max(0, Math.min(1, (a.tartW ?? 0) + (!a.akcio && sz.aktNev === 'all' ? dt : -dt) * 3));
      if (a.tartW > 0.01) retegAlkalmaz(sz, 'tart', a.t, a.tartW);
    }
    // egyszeri emote vége
    if (E.fajta === 'egyszeri') {
      sz._emoteEgyszeri = E.klip !== 'szid';
      if (a.t >= a.vege) { if (helyi) this._leallit(EN, true); else { sz._emoteEgyszeri = false; this.allasok.delete(ki); sz.anim('all'); } }
      return;
    }
    if (E.fajta !== 'kellek') return;
    // kellék-akciók
    a.utolsoAkcio += dt;
    if (a.akcio) {
      const t0 = a.akcioT, t1 = (a.akcioT += dt);
      const at = (s) => t0 < s && t1 >= s;
      if (a.akcio === 'slukk') this._slukk(a, t0, t1, at);
      else this._iszik(ki, a, at, a.akcio === 'koccint');
      const hossz = a.akcio === 'koccint' ? 4.0 : 3.2;
      if (t1 >= hossz) {
        a.akcio = null; sz._emoteEgyszeri = false; a.utolsoAkcio = 0;
        if (helyi && ((a.id === 'cigi' && a.n >= HE.slukkDb) || (a.id === 'pali' && a.n >= HE.kortyDb))) {
          this.J.uzen?.(veletlen(a.id === 'cigi' ? SZOVEG.cigiVege : SZOVEG.paliVege));
          if (a.id === 'cigi' && a.kellek) { this._cigiForras(a).userData.csucs.getWorldPosition(tmpV); this.fust.hamuz(tmpV, 8); }
          this._leallit(EN, true); return;
        }
      }
    } else if (helyi && a.utolsoAkcio > (a.id === 'cigi' ? HE.slukkAuto : HE.kortyAuto)) {
      this.akcio();
    }
    // cigi: izzás lecseng, vékony füstszál a parázsról
    if (a.id === 'cigi' && a.kellek) {
      const c = a.kellek.userData.cigi;
      if (a.akcio !== 'slukk' || a.akcioT > 2.1) c.izzas += (HE.izzasAlap + Math.sin(this._ido * 3 + a.t) * 0.06 - c.izzas) * Math.min(1, dt * 2.5);
      a.kellek.userData.frissit();
      const f = this._cigiForras(a);
      if (f !== a.kellek) { Object.assign(f.userData.cigi, c); f.userData.frissit(); }
      a.wisp -= dt;
      if (a.wisp <= 0 && (sz.obj.visible || f !== a.kellek)) {
        a.wisp = 0.09;
        f.userData.csucs.getWorldPosition(tmpV);
        this.fust.pamacs(tmpV.x, tmpV.y + 0.005, tmpV.z, (Math.random() - 0.5) * 0.02, 0.12, (Math.random() - 0.5) * 0.02, 0.016, 2.4, 0.22);
      }
    }
  }
  /** A kezek/ gyorsítótárában lévő kupica vissza eredeti méretre (máskor a sima kézben tartott kupica is ez). */
  _poharVissza() { const o = this.J.kezek?.targyObj; if (o?.userData.emoteNagy) { o.scale.divideScalar(HE.poharBelso); o.userData.emoteNagy = false; } }
  /** Ahonnan a füst száll: első személyben a saját kezedben lévő szál, különben a figuráé. */
  _cigiForras(a) { return a.fp && this.J.kezek?.targyObj === a.fp ? a.fp : a.kellek; }
  _slukk(a, t0, t1, at) {
    const c = a.kellek?.userData.cigi; if (!c) return;
    // a kéz 1,1 és 2,1 mp között a szájnál (iszik-klip): ekkor izzik fel és ég
    if (t1 > 1.0 && t1 < 2.1) {
      c.izzas += (HE.izzasSlukk - c.izzas) * 0.15;
      const eg = (t1 - Math.max(1.0, t0)) / 1.1 / HE.slukkDb;
      c.hossz = Math.max(0, c.hossz - eg); c.hamu += eg * 0.07 * 0.6;
    }
    if (at(2.1)) a.n++;
    if (at(2.7)) {   // kifújás a szájból, előre-fel
      const sz = a.sz, fej = sz.cs?.Head;
      if (this._cigiForras(a) !== a.kellek) {   // első személyben: a kamera elől, előre-fel (a füstön át látsz)
        const cam = this.J.camera; cam.getWorldPosition(tmpV); cam.getWorldQuaternion(tmpQ);
        tmpV2.set(0, 0.2, -1).applyQuaternion(tmpQ).normalize(); tmpV.addScaledVector(tmpV2, 0.4); tmpV.y -= 0.1; this.fust.kifuj(tmpV, tmpV2, 9, { seb: 1.8, meret: 0.45, atl: 0.45 });
      } else if (fej) { fej.getWorldPosition(tmpV); tmpV.y += 0.02; sz.obj.getWorldQuaternion(tmpQ); tmpV2.set(0, 0.25, 1).applyQuaternion(tmpQ).normalize(); tmpV.addScaledVector(tmpV2, 0.12); this.fust.kifuj(tmpV, tmpV2, 16); }
    }
    if (at(3.0) && a.n % HE.hamuMinden === 0 && c.hamu > 0.001) {   // hamuzás: egy pöccintés
      this._cigiForras(a).userData.csucs.getWorldPosition(tmpV); this.fust.hamuz(tmpV, 6); c.hamu = 0;
    }
  }
  _iszik(ki, a, at, koccint) {
    const helyi = ki === EN;
    if (koccint && at(0.9)) this._csendul(a.sz.obj.position);
    const korty = koccint ? 2.2 : 1.4;
    if (at(korty)) {
      a.n++;
      a.kellek?.userData.szint(Math.max(0, 1 - a.n / HE.kortyDb));
      if (helyi) this.reszeg = Math.min(HE.reszegMax, this.reszeg + (koccint ? HE.reszegKoccint : HE.reszegKorty));
    }
  }
  _csendul(poz) {
    const p = this.J.jatekos.pos, d = Math.hypot(poz.x - p.x, poz.z - p.z);
    if (d > 14 || this._csendulT > this._ido - 0.3) return;
    this._csendulT = this._ido;
    try { this.J.ui?.hang?.('uveg', { vol: 0.7 * (1 - d / 14), pitch: 1.5 }); } catch (e) { /* nincs hang */ }
  }

  /** Részeg kamera: a kamera beállítása után. Kikapcsolható (Beállítások → Részeg kamera; a „visszafogott mozgás” is kikapcsolja). */
  kamera(dt) {
    if (this.reszeg <= 0.001) return;
    const b = this.J.ui?.beallitasok || {};
    if (b.reszegKamera === false || b.mozgas === false || b.mozgas === 0) return;
    const r = this.reszeg, t = this._ido, cam = this.J.camera;
    const r2_ = r * r * (3 - 2 * r);
    cam.rotation.z += (Math.sin(t * 0.7) + 0.35 * Math.sin(t * 1.9 + 1)) * HE.reszegBillenes * r2_;
    cam.rotation.x += Math.sin(t * 0.53 + 2) * HE.reszegBillenes * 0.35 * r2_;
    const o = Math.sin(t * 0.45) * HE.reszegLenges * r2_;
    cam.position.x += Math.cos(this.J.jatekos.yaw) * o; cam.position.z += -Math.sin(this.J.jatekos.yaw) * o;
  }

  /** Tesztkampó. */
  allapot() {
    return {
      reszeg: +this.reszeg.toFixed(3),
      nezet: this.J.jatekos.nezet,
      allasok: [...this.allasok].map(([ki, a]) => ({ ki, id: a.id, t: +a.t.toFixed(2), n: a.n, akcio: a.akcio, anim: a.sz?.aktNev || null,
        kellek: a.kellek?.name || null, latszik: !!a.sz?.obj.visible, irany: a.irany == null ? null : +a.irany.toFixed(2),
        cigi: a.kellek?.userData.cigi ? { ...a.kellek.userData.cigi } : undefined })),
      fust: this.fust.alfa.filter(x => x > 0.01).length,
    };
  }
}
