// Kisüsti — szedés és hordó mint munka (CORE-KRITIKA 2/C).
//   • a fán E = egy rázás: a korona megrezzen, FRUIT_PER_PICK (4) kg gyümölcs lepotyog, és a fa alól a ládába röppen;
//   • a láda a tanya udvarán áll, és látszik, mennyi van benne (gyümölcs a tetején);
//   • a hordónál E = beöntés panel nélkül: a láda tartalma ívben a hordóba repül (Shift+E: a régi panel, adalékkal).
// Csak egyjátékos, nem tesztmódban (a próbák a régi utat mérik).
import * as THREE from 'three';
import { prop } from './vilag/betolto.js';
import { fruitObj } from './vilag/tanya.js';

export const SZEDES_HANGOLAS = {
  ladaPoz: [1.3, 5.6],       // a gyümölcsösláda helye a tanya udvarán (x, z)
  ladaMeret: 2.2,
  razasMp: 0.55, razasSzog: 0.06,
  esesMp: 0.55,              // a gyümölcs ennyi idő alatt ér földet
  repulMp: 0.6,              // a földről a ládába
  ladaMax: 14,               // ennyi gyümölcsdarab fér a láda tetejére (látvány)
  kgPerDarab: 2,
};
const H = SZEDES_HANGOLAS;
const _v = new THREE.Vector3();

export class Szedes3D {
  constructor(J) {
    this.J = J;
    const ctx = { dinamikus: o => J.scene.add(o), rnd: Math.random };
    this.ctx = ctx;
    const g = new THREE.Group();
    const x = H.ladaPoz[0], z = H.ladaPoz[1];
    g.position.set(x, J.V.talaj(x, z), z); g.rotation.y = 0.35;
    prop('survival-kit/box-open', 0, 0, 0, H.ladaMeret, 0, g);
    J.scene.add(g); this.lada = g;
    this.tartalom = [];       // a láda tetején látszó gyümölcsök
    this.ladaTipus = null;
    this.tetoY = null;
    g.visible = this.aktiv();
  }
  aktiv() { return !this.J.TEST && !this.J.coop; }
  _teto() {
    if (this.tetoY == null) { const b = new THREE.Box3().setFromObject(this.lada); if (b.isEmpty()) return null; this.tetoY = b.max.y - this.lada.position.y; this.felX = (b.max.x - b.min.x) * 0.32; this.felZ = (b.max.z - b.min.z) * 0.3; }
    return this.tetoY;
  }
  /** A fa megrázása után (a sim már levette a kg-ot): korona-remegés, lepotyogó gyümölcs, a ládába röppen. */
  razas(prop, slot, kg, tipus) {
    const J = this.J;
    const fa = prop === 'tanya' ? J.V.tanya.fak?.[slot] : null;
    if (fa) {
      const ry0 = fa.rotation.z, rx0 = fa.rotation.x;
      J.tweenek.push({ t: 0, dur: H.razasMp, f: a => { const k = Math.sin(a * Math.PI * 7) * (1 - a); fa.rotation.z = ry0 + k * H.razasSzog; fa.rotation.x = rx0 + k * H.razasSzog * 0.6; }, kesz: () => { fa.rotation.z = ry0; fa.rotation.x = rx0; } });
    }
    J.hang.play('gyumolcs', { pos: fa || undefined, vol: 0.9 });
    const kozep = fa ? fa.position : J.jatekosPoz();
    const db = Math.max(1, Math.round(kg));
    for (let i = 0; i < db; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.5 + Math.random() * 0.9;
      const p0 = new THREE.Vector3(kozep.x + Math.cos(a) * r, 1.9 + Math.random() * 0.5, kozep.z + Math.sin(a) * r);
      const fold = J.V.talaj(p0.x, p0.z) + 0.06;
      const o = fruitObj(this.ctx, tipus, p0.x, p0.y, p0.z, 1.5);
      const kes = i * 0.07;
      const pFold = new THREE.Vector3(p0.x, fold, p0.z);
      J.tweenek.push({ t: -kes, dur: H.esesMp, f: t => { const u = Math.max(0, t); o.position.set(p0.x, p0.y + (fold - p0.y) * u * u, p0.z); }, kesz: () => {
        J.hang.play('gyumolcs', { pos: o, vol: 0.25, pitch: 1.3 });
        // a földről ívben a ládába
        const teto = this._teto() ?? 0.5;
        const cel = this.lada.localToWorld(new THREE.Vector3((Math.random() - 0.5) * 0.3, teto, (Math.random() - 0.5) * 0.3));
        J.tweenek.push({ t: -0.25, dur: H.repulMp, f: t => { const u = Math.max(0, t); o.position.lerpVectors(pFold, cel, u); o.position.y += Math.sin(u * Math.PI) * 1.2; }, kesz: () => { o.removeFromParent(); this.frissit(true); } });
      } });
    }
  }
  /** A láda tartalma a sim készletéből (gyümölcs kg) — darabok a tetején. */
  frissit(puff = false) {
    if (!this.aktiv()) { this.lada.visible = false; return; }
    this.lada.visible = true;
    const S = this.J.S; if (!S) return;
    const gy = S.keszlet?.gyumolcs || {};
    let kg = 0, tipus = null, max = 0;
    for (const [k, g] of Object.entries(gy)) { kg += g.kg; if (g.kg > max) { max = g.kg; tipus = k; } }
    const kell = Math.min(H.ladaMax, Math.ceil(kg / H.kgPerDarab));
    const teto = this._teto(); if (teto == null) return;
    if (tipus && tipus !== this.ladaTipus) { for (const o of this.tartalom) o.removeFromParent(); this.tartalom = []; this.ladaTipus = tipus; }
    while (this.tartalom.length > kell) this.tartalom.pop().removeFromParent();
    while (this.tartalom.length < kell && tipus) {
      const i = this.tartalom.length, sor = Math.floor(i / 7), k = i % 7;
      const o = fruitObj(this.ctx, tipus, 0, 0, 0, 1.4, this.lada);
      o.position.set(((k % 4) - 1.5) / 1.5 * this.felX * 0.8 + (sor ? 0.05 : 0), teto - 0.1 + sor * 0.07, (k < 4 ? -0.5 : 0.5) * this.felZ * 0.9);
      this.tartalom.push(o);
    }
    if (puff && this.tartalom.length) { const o = this.tartalom.at(-1); this.J.tweenek.push({ t: 0, dur: 0.25, f: a => o.scale.setScalar(1 + Math.sin(a * Math.PI) * 0.25) }); }
  }
  /** E a hordónál: a láda tartalma ívben a hordóba (a sim már töltött). */
  beontes(hordo) {
    const J = this.J, teto = this._teto() ?? 0.5;
    const tipus = this.ladaTipus || 'szilva';
    const cel = new THREE.Vector3(); hordo.getWorldPosition(cel); cel.y += 1.0;
    const indul = J.camera.position.clone().add(new THREE.Vector3(0, -0.45, 0));
    for (let i = 0; i < 8; i++) {
      const o = fruitObj(this.ctx, tipus, indul.x, indul.y, indul.z, 1.5);
      const p0 = indul.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.3, 0, (Math.random() - 0.5) * 0.3));
      J.tweenek.push({ t: -i * 0.06, dur: 0.45, f: t => { const u = Math.max(0, t); o.position.lerpVectors(p0, cel, u); o.position.y += Math.sin(u * Math.PI) * 0.6; }, kesz: () => o.removeFromParent() });
    }
    J.hang.play('hordo_fedel', { pos: hordo, vol: 0.7 });
    setTimeout(() => J.hang.play('gyumolcs', { pos: hordo, vol: 0.8, pitch: 0.8 }), 300);
    this.frissit();
    void teto;
  }
  update() {
    this._t = (this._t || 0) + 1;
    if (this._t % 15 === 0) this.frissit();
  }
}
