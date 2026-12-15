// Kisüsti — csínytevés: a kukoricadarára odacsődülő tyúkok. A szomszéd tyúkjai a legszabadabb irányból rohannak be,
// körbecsipkedik a darás célpontot (figurát vagy a földet), követik, ha elmegy, aztán elszaladnak. 2026-11-29 óta a
// fauna tyúkja (vilag/fauna: egy SkinnedMesh, csontvázas járás, csipegetés, szárnycsapkodás); a csapat ~15 mp-ig él.
import * as THREE from 'three';
import { fajGeo } from '../vilag/fauna/fajok.js';
import { peldany } from '../vilag/fauna/rig.js';
import { Mozgato } from '../vilag/fauna/mozgas.js';

/** mulberry32: a coop minden gépén ugyanaz a csapat (irány, szín). */
export function rnd32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export class Tyukok {
  /** J: a játék állapota (scene, V); hangok: CsinyHangok; hat: Hatasok. */
  constructor(J, hangok, hat) { this.J = J; this.hangok = hangok; this.hat = hat; this.csapatok = []; }
  /**
   * Csapat a célhoz. cel(): {x, z} a célpont mostani helye (figura, játékos vagy földpont); seed: a csapat sorsolása.
   * o: {db, mp (meddig csipked), honnan: {x,z} a dara helye}
   */
  hiv(cel, seed, o = {}) {
    const R = rnd32(seed), V = this.J.V, c0 = cel();
    // a legszabadabb irány 16 m-ről: ahol a legkevesebb épületen futnának át
    let jo = 0, min = 1e9;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + R() * 0.2; let ut = 0;
      for (let d = 2; d <= 16; d += 1) if (V.utk.inside(c0.x + Math.cos(a) * d, c0.z + Math.sin(a) * d, 0.15)) ut++;
      if (ut < min) { min = ut; jo = a; }
    }
    const db = o.db ?? 6, lista = [];
    for (let i = 0; i < db; i++) {
      const faj = i === 0 && R() < 0.35 ? 'kakas' : 'tyuk', Rr = peldany(fajGeo(faj, Math.floor(R() * 4))), M = new Mozgato(Rr, faj, R());
      const obj = new THREE.Group(); obj.name = 'csiny:tyuk'; obj.add(Rr.mesh);
      const a = jo + (R() - 0.5) * 0.9, d = 14 + R() * 5;
      obj.position.set(c0.x + Math.cos(a) * d, 0, c0.z + Math.sin(a) * d); obj.position.y = V.talaj(obj.position.x, obj.position.z);
      obj.scale.setScalar(0.9 + R() * 0.25);
      this.J.scene.add(obj);
      lista.push({ obj, M, R: Rr, seb: 3.4 + R() * 1.4, fazis: R() * 7, ofs: (R() - 0.5) * Math.PI * 2, tav: 0.35 + R() * 0.55, csip: 0, ki: null, t: 0, v: 0 });
    }
    const cs = { cel, lista, t: 0, mp: o.mp ?? 10, kotT: 0.4, kifele: jo, R };
    this.csapatok.push(cs);
    this.hangok.play('szarny', { x: c0.x + Math.cos(jo) * 12, y: c0.y ?? 0, z: c0.z + Math.sin(jo) * 12 });
    return cs;
  }
  /** Hány tyúk van most a pont körül r-en belül (a lakók reakciójához). */
  korul(x, z, r = 1.4) { let n = 0; for (const c of this.csapatok) for (const t of c.lista) if (Math.hypot(t.obj.position.x - x, t.obj.position.z - z) < r) n++; return n; }
  update(dt) {
    const V = this.J.V;
    for (let k = this.csapatok.length - 1; k >= 0; k--) {
      const cs = this.csapatok[k]; cs.t += dt;
      const c = cs.cel(), megy = cs.t > cs.mp;
      let kozel = 0, sx = 0, sz = 0;
      for (const t of cs.lista) {
        const o = t.obj; t.t += dt;
        let tx, tz;
        if (megy) { tx = o.position.x + Math.cos(cs.kifele + t.ofs * 0.3) * 10; tz = o.position.z + Math.sin(cs.kifele + t.ofs * 0.3) * 10; }
        else { const a = t.ofs + Math.sin(t.t * 0.4 + t.fazis) * 0.8; tx = c.x + Math.cos(a) * t.tav; tz = c.z + Math.sin(a) * t.tav; }
        const dx = tx - o.position.x, dz = tz - o.position.z, d = Math.hypot(dx, dz);
        const seb = megy ? t.seb * 1.2 : d > 1.2 ? t.seb : d > 0.12 ? 1.2 : 0;
        if (d > 0.01 && seb > 0) { const l = Math.min(d, seb * dt); o.position.x += dx / d * l; o.position.z += dz / d * l; }
        t.v += ((d > 0.01 ? seb : 0) - t.v) * Math.min(1, dt * 8);
        const fut = seb > 1.5;
        o.position.y = V.talaj(o.position.x, o.position.z);
        const ry = d > 0.05 ? Math.atan2(dx, dz) : Math.atan2(c.x - o.position.x, c.z - o.position.z);
        let dr = ry - o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); o.rotation.y += dr * Math.min(1, dt * (fut ? 12 : 5));
        // csontvázas mozgás: futás közben csapkodó szárny, a célnál csipegetés
        t.M.v = t.v; t.M.cel.riadt = fut ? 1 : 0; t.M.cel.csipeg = !fut && !megy ? 1 : 0;
        t.M.update(dt);
        if (!megy && d < 1.5) { kozel++; sx += o.position.x; sz += o.position.z; }
      }
      // kotkodácsolás és néha egy szárnycsapás
      cs.kotT -= dt;
      if (cs.kotT <= 0 && (kozel || !megy)) {
        cs.kotT = 0.35 + Math.random() * 0.8;
        const t = cs.lista[Math.floor(Math.random() * cs.lista.length)].obj.position;
        this.hangok.play(Math.random() < 0.18 ? 'szarny' : 'kot', t);
        if (kozel && Math.random() < 0.3) this.hat.froccs({ x: sx / kozel, y: (c.y ?? V.talaj(c.x, c.z)) + 0.25, z: sz / kozel }, 2, Math.random() < 0.5 ? 0xf3eee2 : 0xa8582a, 1, { fel: 1.5, mp: 1.6, grav: 0.12 });   // toll
      }
      if (cs.t > cs.mp + 6) { for (const t of cs.lista) { t.obj.removeFromParent(); t.R.mesh.skeleton?.dispose?.(); } this.csapatok.splice(k, 1); }
    }
  }
  dispose() { for (const c of this.csapatok) for (const t of c.lista) t.obj.removeFromParent(); this.csapatok = []; }
}
