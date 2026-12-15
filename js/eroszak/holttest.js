// Kisüsti — erőszak: a holttest. Olcsó, fizikailag hihető esés ragdoll helyett:
//   1. a halott figura helyére a SAJÁT példányunk kerül (ugyanabból a leírásból, ugyanazzal a sebes hálóval), így a
//      gazdája (gyalogos-rutin, falu élete, beszélők) nem rángathatja tovább;
//   2. a 'hal' klip (UAL Death01, retargetelve) hátrafelé dönti, a találat irányába fordítva, a lökés (sörét: ~3,6 m/s,
//      ököl: ~1 m/s) a földön csúsztatja (súrlódással, falnak nem megy át);
//   3. földet éréskor a terep normáljához fekszik (lejtőn nem lóg a levegőben, nem süllyed bele), a tócsa megindul;
//   4. EH.testUpdateMp után a csontváz áll: a holttestnek nincs képkockánkénti költsége (1 rajzhívás + árnyék).
import * as THREE from 'three';
import { Szereplo } from '../szereplok/szereplo.js';
import { EH } from './adat.js';
import { terepNormal } from './ver.js';

const FEL = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion();

/** A fekvő test ne süllyedjen a talajba: a 'hal' klip (UAL Death01) végén a csípő a talpszint alá kerül (a forrás-csontváz
 *  testvastagsága más), ezért a figura belső csoportját annyival emeljük, hogy a csípő, a mellkas és a fej a talaj fölött
 *  legyen (13 / 13 / 11 cm). Álló figurán 0 — ezért zuhanás közben is folyamatosan, simítva futhat. dt null: azonnal. */
export function fekvoEmel(sz, talaj, dt = null) {
  const b = sz.belso, cs = sz.cs, most = b.position.y; let kell = 0;
  for (const [n, r] of [['Hips', 0.13], ['Chest', 0.13], ['Head', 0.11]]) {
    const c = cs[n]; if (!c) continue; const p = c.getWorldPosition(_w);
    kell = Math.max(kell, talaj(p.x, p.z) + r - (p.y - most));
  }
  kell = Math.min(0.5, kell);
  b.position.y = dt == null ? kell : most + (kell - most) * Math.min(1, dt * 14);
  b.updateMatrixWorld(true);
}

export class Holttest {
  /**
   * J: játék; o: { kulcs, nev, spec, pos {x,y,z}, ry, loki {x,z} (m/s), geo (a sebes háló geometriája, klón),
   *   ido (a 'hal' klip kezdőideje, ha már a földön volt: KO-ból), kesz: {q:[x,y,z,w], p:[x,y,z]} (mentésből: azonnal fekszik),
   *   tocsa (m), ver (Ver), fegyver }
   */
  constructor(J, o) {
    this.J = J; this.o = o; this.kulcs = o.kulcs; this.nev = o.nev || '';
    const sz = this.sz = new Szereplo({ ...o.spec, seed: o.spec?.seed });
    const ob = this.obj = sz.obj; ob.name = 'holttest:' + o.kulcs; ob.userData.holttest = this; ob.userData.cim = o.nev;
    if (o.geo) { sz.mesh.geometry = o.geo; sz.mesh.userData.sajatGeo = true; }
    sz.mesh.frustumCulled = false;   // a fekvő test a kötési gömbön kívül esik
    ob.position.set(o.pos.x, o.pos.y, o.pos.z); ob.rotation.set(0, o.ry || 0, 0);
    J.scene.add(ob);
    this.yaw = new THREE.Quaternion().setFromAxisAngle(FEL, o.ry || 0);
    this.vel = new THREE.Vector2(o.loki?.x || 0, o.loki?.z || 0);
    this.t = 0; this.billen = 0; this.cel = null; this.tocsa = null; this.pontok = [];
    const klip = sz.S.klipek.hal; this.dur = klip ? klip.duration : 1.5;
    if (klip) {
      const azonnal = o.ido != null || !!o.kesz;
      if (azonnal) sz.mixer.stopAllAction();   // a konstruktor alapállása ne keveredjen bele (fekve kezd)
      sz.anim('hal', { atmenet: azonnal ? 0 : 0.08, ujra: true });
      sz._utana = null;   // a klip végén NE álljon vissza az alapállásba (a Szereplo egyszeri klip után 'all'-ra vált)
      if (o.ido != null) { sz.akt.time = Math.min(this.dur, o.ido); sz.mixer.update(0); }
    }
    if (o.kesz) {
      // mentésből: azonnal fekszik, a tócsa kész
      if (sz.akt) { sz.akt.time = this.dur - 1e-3; sz.akt.setEffectiveWeight(1); }
      sz.mixer.update(0); sz.obj.updateMatrixWorld(true);
      ob.quaternion.fromArray(o.kesz.q); ob.position.fromArray(o.kesz.p);
      this.t = 1e3; this.fazis = 'nyugszik';
      ob.updateMatrixWorld(true); fekvoEmel(sz, J.V.talaj); this._pontok();
      if (o.ver) this.tocsa = o.ver.tocsa(this._kozep(), o.tocsa || 0.6, EH.tocsaNo, true);
    } else this.fazis = 'zuhan';
    this.foldonT = o.ido != null ? 0 : this.dur * 0.62;   // a Death01 ennyinél ér földet
  }
  /** A csípő (a tócsa közepe) világtérben. */
  _kozep() { const c = this.sz.cs; return (c.Chest || c.Hips).getWorldPosition(new THREE.Vector3()).lerp(c.Hips.getWorldPosition(_w), 0.5); }
  /** A test pontjai a találatvizsgálathoz (fej, mellkas, csípő, térdek). */
  _pontok() {
    const c = this.sz.cs;
    this.pontok = ['Head', 'Chest', 'Hips', 'LowerLegL', 'LowerLegR'].filter(n => c[n]).map(n => c[n].getWorldPosition(new THREE.Vector3()));
  }
  /** Sugár–test (gömbök a csontokon): t vagy null. */
  metsz(o, d, tav) {
    let best = null;
    for (const p of this.pontok) {
      const v = _v.subVectors(o, p), b = v.dot(d), cc = v.lengthSq() - 0.24 * 0.24, D = b * b - cc; if (D < 0) continue;
      const t = -b - Math.sqrt(D); if (t > 0 && t < tav && (best == null || t < best)) best = t;
    }
    return best;
  }
  /** Találat a holttesten: a lövés / rúgás megrántja (kis csúszás és rándulás), és vérzik. */
  rant(irany, ero = 1) {
    this.vel.x += irany.x * 0.5 * ero; this.vel.y += irany.z * 0.5 * ero;
    if (this.fazis === 'nyugszik') { this.fazis = 'ujra'; this.t = Math.min(this.t, EH.testUpdateMp - 0.6); }
  }
  update(dt) {
    if (this.fazis === 'nyugszik') return;
    const J = this.J, V = J.V, ob = this.obj, sz = this.sz;
    this.t += dt;
    // csúszás (súrlódás), falnak nem megy
    const sp = this.vel.length();
    if (sp > 0.01) {
      const nx = ob.position.x + this.vel.x * dt, nz = ob.position.z + this.vel.y * dt;
      if (!V.utk.inside(nx, nz, 0.25) && !V.vizben?.(nx, nz)) { ob.position.x = nx; ob.position.z = nz; } else this.vel.multiplyScalar(-0.2);
      this.vel.multiplyScalar(Math.max(0, 1 - dt * (this.t < this.foldonT ? 2.2 : 7)));
    }
    if (this.fazis === 'zuhan' || this.fazis === 'ujra') sz.update(dt);
    // földet ér: a terep normáljához fekszik (a csípő körül), a tócsa indul
    if (this.t >= this.foldonT && !this.cel) {
      ob.updateMatrixWorld(true);
      const k = this._kozep();
      terepNormal(V.talaj, k.x, k.z, 0.5, _n);
      this.cel = new THREE.Quaternion().setFromUnitVectors(FEL, _n).multiply(this.yaw);
      this.J.eroszak?.hangok.play('zuhan', k, { nehez: true });
      const hat = J.csiny?.hat; hat?.pamacsok(k.setY(V.talaj(k.x, k.z) + 0.05), 4, 0x8a7558, { r: 0.35, fel: 0.25, mp: 1.4, alfa: 0.35, seb: 0.4 });
    }
    if (this.cel) { this.billen = Math.min(1, this.billen + dt * 4); ob.quaternion.copy(this.yaw).slerp(this.cel, this.billen); }
    // magasság: a gyökér a talajon, a test (csípő, mellkas, fej) nem süllyed bele (lejtőn sem)
    ob.position.y = V.talaj(ob.position.x, ob.position.z);
    ob.updateMatrixWorld(true); fekvoEmel(sz, V.talaj, dt);
    if (!this.tocsa && this.cel && this.o.ver && this.t > this.foldonT + 0.4) { ob.updateMatrixWorld(true); this.tocsa = this.o.ver.tocsa(this._kozep(), this.o.tocsa || 0.6); }
    if (this.t > EH.testUpdateMp && sp < 0.02 && this.billen >= 1) {
      this.fazis = 'nyugszik'; ob.updateMatrixWorld(true); this._pontok();
    }
    if (this.t > this.foldonT) { ob.updateMatrixWorld(true); this._pontok(); }
  }
  /** A mentéshez: a fekvő test helye és tájolása. */
  allas() { return { q: this.obj.quaternion.toArray().map(x => +x.toFixed(4)), p: this.obj.position.toArray().map(x => +x.toFixed(3)) }; }
  torol() {
    this.o.ver?.tocsaTorol(this.tocsa); this.tocsa = null;
    this.obj.removeFromParent();
    if (this.sz.mesh.userData.sajatGeo) this.sz.mesh.geometry.dispose();
  }
}
