// Kisüsti — csínytevés: a lakók. Minden Szereplo-figura célpont (gyalogosok, beszélő NPC-k, a falu életképei, a
// rendőr), a gazdája rendszerét nem írjuk át: a reakció idejére a figura animációját „lezárjuk” (a gazda hívásai
// addig nem váltanak), a gyalogost megállítjuk (npc.var), és csak őt mozgatjuk (menekül). A reakció végén minden
// visszaáll. A sértett lakó emlékszik (harag, localStorage): legközelebb beszól, a második találatnál visszadob.
import * as THREE from 'three';
import { szereplo } from '../szereplok/szereplo.js';
import { V5_TIPUS } from '../szereplok/tipusok.js';
import { sor, vel, hivatalos, SOROK, POCSAI } from './szovegek.js';

const HAR_KULCS = 'kisusti.csiny.harag';
const most = () => performance.now();

/** Animáció a figurán, lezárva mp-ig: a gazda (npc, beszélők, falu élete) közben hiába hív anim()-ot / halad()-ot. */
function zarAnim(sz, nev, mp, o = {}) {
  if (!sz) return;
  if (!sz._csEredeti) {
    const e = sz._csEredeti = sz.anim.bind(sz);
    sz.anim = (n, oo) => (most() < sz._csZar ? true : e(n, oo));
  }
  sz._csZar = 0;
  sz._csEredeti(nev, { ujra: true, ...o });
  sz._csZar = most() + mp * 1000;
}
const feloldAnim = sz => { if (sz) sz._csZar = 0; };

export class Lakok {
  /** cs: a Csiny (a papucs-dobáshoz és a botrányhoz), J: a játék állapota. */
  constructor(J, cs) {
    this.J = J; this.cs = cs; this.lista = []; this._fr = 0; this.byObj = new WeakMap();
    try { this.harag = JSON.parse(localStorage.getItem(HAR_KULCS) || '{}'); } catch (e) { this.harag = {}; }
    this.rendorok = [];
  }
  _ment() { try { localStorage.setItem(HAR_KULCS, JSON.stringify(this.harag)); } catch (e) { /* */ } }

  // ---------------------------------------------------------------- nyilvántartás
  /** A látható figurák (0,4 mp-enként frissül): a jelenet első két szintjén minden Szereplo, a saját testen és a társakon kívül. */
  frissit() {
    const J = this.J, sajat = J.jatekos?.figura?.obj, npcBy = new Map();
    for (const n of J.npc?.lista || []) if (n.obj) npcBy.set(n.obj, n);
    const uj = [];
    const nez = o => {
      const sz = o.userData?.szereplo; if (!sz || o === sajat || o.userData.tars || o.userData.holttest || o.userData.halott) return false;   // holttest, halott: js/eroszak/
      let F = this.byObj.get(o);
      if (!F) {
        const n = npcBy.get(o) || null;
        F = { obj: o, sz, n, kulcs: n ? 'gy:' + (n.idx ?? '') : (o.name || ''), hiv: hivatalos(sz, o), r: null, bub: null, bubT: 0, koszT: 0 };
        this.byObj.set(o, F);
      }
      uj.push(F); return true;
    };
    for (const c of J.scene.children) { if (nez(c)) continue; if (c.children.length < 40) for (const cc of c.children) nez(cc); }
    this.lista = uj;
  }
  /** Eltalált figura: a pont a hengerén belül (r sugár, 1,85 m magas). Visszaad: F vagy null. */
  talal(p, r = 0.36) {
    let best = null, bd = 1e9;
    for (const F of this.lista) {
      const o = F.obj; if (!o.visible || !o.parent) continue;
      const w = o.getWorldPosition(_w), d = Math.hypot(p.x - w.x, p.z - w.z);
      if (d < r && p.y > w.y - 0.05 && p.y < w.y + 1.85 && d < bd) { best = F; bd = d; }
    }
    return best;
  }
  /** A pont körüli figurák (r-en belül), távolság szerint. */
  korul(x, z, r) {
    const t = [];
    for (const F of this.lista) { if (!F.obj.visible || !F.obj.parent) continue; const w = F.obj.getWorldPosition(_w), d = Math.hypot(x - w.x, z - w.z); if (d < r) t.push({ F, d }); }
    return t.sort((a, b) => a.d - b.d);
  }
  vilagPoz(F) { return F.obj.getWorldPosition(new THREE.Vector3()); }

  // ---------------------------------------------------------------- beszéd
  buborek(F, szoveg, mp = 2.6) {
    if (!szoveg) return;
    const J = this.J;
    if (!F.bub) { F.bub = J.cimke(F.obj, szoveg, 2.2, 15); F.bub.tav = 32; F.bub.el?.classList.add('cs-bub'); if (F.hiv) F.bub.el?.classList.add('hiv'); }
    else F.bub.text = szoveg;
    F.bubT = mp;
  }

  // ---------------------------------------------------------------- reakciók
  /**
   * A lakó reagál. fajta: 'csuzli'|'tojas'|'viz'|'buz'|'petarda'|'tyuk'|'harag'|'papucs-ki'; src: {x,z} honnan jött;
   * o: {dobo: 'en' | társ-id | null, seed}. Visszaad: {uj: bool (most kezdett), harag (a lakó haragja)}.
   */
  reagal(F, fajta, src, o = {}) {
    if (F.obj.userData.eroszakAll || F.obj.userData.halott) return { uj: false, harag: this.harag[F.kulcs] || 0 };   // az erőszak-modul vezeti (fekszik, rándul, verekszik)
    const sz = F.sz, n = F.n, w = this.vilagPoz(F);
    const elo = F.r && F.r.t < F.r.vege;
    if (elo && (fajta === 'buz' || fajta === 'tyuk' || fajta === 'viz') && F.r.fajta === fajta) { F.r.vege = Math.max(F.r.vege, F.r.t + 1.5); return { uj: false, harag: this.harag[F.kulcs] || 0 }; }
    const r = { elozo: F.r?.elozo ?? (['szid', 'gesztikulal', 'ijedt', 'megrezzen', 'atad', 'rohan'].includes(sz.aktNev) ? 'all' : sz.aktNev), fajta, t: 0, vege: 2.6, lepes: [], nez: null, el: null, hop: 0, hopT: 0, menekul: null, dobo: o.dobo ?? null, src };
    const elore = (t, f) => r.lepes.push({ t, f });
    const szem = () => { r.nez = { x: src.x, z: src.z, el: false }; };
    const hatat = () => { r.nez = { x: src.x, z: src.z, el: true }; };
    const mond = (k, mp = 2.6) => this.buborek(F, F.hiv && (fajta === 'tojas' || fajta === 'csuzli' || fajta === 'viz') ? vel(SOROK.hivatal) : sor(k, sz), mp);
    const sertes = fajta === 'tojas' || fajta === 'csuzli' || fajta === 'viz' || fajta === 'petarda' || fajta === 'tyuk';
    if (sertes && F.kulcs) { this.harag[F.kulcs] = Math.min(9, (this.harag[F.kulcs] || 0) + (fajta === 'csuzli' || fajta === 'viz' ? 0.5 : 1)); this._ment(); }
    const harag = this.harag[F.kulcs] || 0;
    switch (fajta) {
      case 'csuzli':
        zarAnim(sz, 'megrezzen', 0.65); r.hop = 0.07;
        elore(0.55, () => { szem(); zarAnim(sz, 'szid', 2.0); mond('csuzli'); }); r.vege = 2.6; break;
      case 'tojas':
        zarAnim(sz, 'megrezzen', 0.6); r.hop = 0.1;
        elore(0.5, () => { szem(); zarAnim(sz, 'szid', 2.6); mond('tojas', 3); }); r.vege = 3.2; break;
      case 'viz':
        zarAnim(sz, 'ijedt', 1.1); r.hop = 0.14;
        elore(1.0, () => { szem(); zarAnim(sz, 'szid', 2.0); mond('viz'); }); r.vege = 3.1; break;
      case 'buz': {
        // kezek az arc elé (befogja az orrát), hátrahőköl, aztán legyezve szitkozódik; a gyalogos odébb is áll
        const neni = sz?.spec?.nem === 'n';
        szem(); zarAnim(sz, 'ijedt', 1.5); r.hop = 0.1;
        this.cs?.hangok?.play('undor', { x: w.x, y: w.y + 1.6, z: w.z }, { mag: neni ? 1.55 + Math.random() * 0.2 : 0.85 + Math.random() * 0.25 });
        this.buborek(F, F.hiv ? vel(SOROK.hivBuz) : sor('buz', sz), 3);
        elore(1.4, () => { hatat(); zarAnim(sz, 'gesztikulal', 2.6); });
        if (n) elore(1.5, () => { r.menekul = { seb: 2.3, mp: 3.2, anim: 'setal' }; });
        elore(3.6, () => this.buborek(F, sor('buzUtana', sz), 2.2));
        r.vege = n ? 6.0 : 5.4; break;
      }
      case 'petarda':
        zarAnim(sz, 'ijedt', 1.6); r.hop = 0.38; mond('petarda', 2.2);
        if (n) { hatat(); elore(0.35, () => { r.menekul = { seb: 4.4, mp: 2.6, anim: 'rohan' }; }); elore(3.0, () => { szem(); zarAnim(sz, 'szid', 1.8); }); r.vege = 4.9; }
        else { elore(1.5, () => { szem(); zarAnim(sz, 'szid', 1.8); }); r.vege = 3.4; }
        break;
      case 'tyuk':
        zarAnim(sz, 'ijedt', 0.9); r.hop = 0.12; mond('tyuk', 2.4);
        elore(0.9, () => { zarAnim(sz, 'gesztikulal', 3.5); });
        if (n) elore(2.0, () => { hatat(); r.menekul = { seb: 1.5, mp: 4, anim: 'setal' }; });
        elore(4.0, () => this.buborek(F, sor('tyuk', sz), 2.2)); r.vege = 6.4; break;
      case 'harag':
        szem(); zarAnim(sz, 'szid', 1.8); this.buborek(F, sor('harag', sz), 2.6); r.vege = 2.2; break;
      case 'tanu':
        szem(); zarAnim(sz, 'beszel', 2.6); this.buborek(F, sor('tanu', sz), 3); r.vege = 3; break;
    }
    // visszadob: a második sértésnél, ha a dobó elég közel van (a papucs nem sebez, csak csattan)
    if (sertes && fajta !== 'petarda' && harag >= 2 && o.dobo != null && !F.hiv && Math.random() < 0.85) {
      const t0 = r.vege;
      elore(t0, () => { szem(); zarAnim(sz, 'atad', 1.0, { sebesseg: 1.4 }); this.buborek(F, sor('papucs', sz), 2); });
      elore(t0 + 0.35, () => this.cs.papucsDob(F, o.dobo));
      r.vege = t0 + 1.3;
    }
    F.r = r;
    if (n) n.var = Math.max(n.var || 0, r.vege + 0.2);
    return { uj: true, harag };
  }

  /** Pocsai törzsőrmester elindul a tetteshez. cel(): {x,z} vagy null (eltűnt); o.kesz(): a kioktatás után (következmények). */
  rendorJon(cel, o = {}) {
    const J = this.J, V = J.V, c0 = cel(); if (!c0) return null;
    if (this.rendorok.some(R => !R.vege)) return null;
    const sz = szereplo(V5_TIPUS.rendor);
    sz.obj.name = 'csiny:pocsai'; sz.obj.userData.cim = 'körzeti megbízott';
    // a kamera elől, a legszabadabb irányból, 24 m-ről (látod jönni)
    const cam = J.camera, fw = new THREE.Vector3(); cam.getWorldDirection(fw);
    const a0 = Math.atan2(fw.z, fw.x);
    let jo = a0, min = 1e9;
    for (let k = -4; k <= 4; k++) {
      const a = a0 + k * 0.3; let ut = Math.abs(k) * 0.3;
      for (let d = 2; d <= 24; d++) if (V.utk.inside(c0.x + Math.cos(a) * d, c0.z + Math.sin(a) * d, 0.3)) ut++;
      if (ut < min) { min = ut; jo = a; }
    }
    const x = c0.x + Math.cos(jo) * 24, z = c0.z + Math.sin(jo) * 24;
    sz.obj.position.set(x, V.talaj(x, z), z);
    J.scene.add(sz.obj); J.G?.kontakt?.(sz.obj, 0.42, 0.42);
    const R = { sz, obj: sz.obj, cel, o, fazis: 'jon', t: 0, sor: 0, honnan: { x, z }, vege: false, cimke: J.cimke(sz.obj, POCSAI.nev, 2.05, 13) };
    R.cimke.tav = 40;
    this.rendorok.push(R);
    const F = { obj: sz.obj, sz, n: null, kulcs: 'csiny:pocsai', hiv: true, r: null, bub: null, bubT: 0, koszT: 0, rendor: R };
    this.byObj.set(sz.obj, F); R.F = F;
    return R;
  }
  _rendorUpdate(R, dt) {
    const J = this.J, V = J.V, o = R.obj, sz = R.sz;
    R.t += dt;
    const c = R.cel(); const dx = c ? c.x - o.position.x : 0, dz = c ? c.z - o.position.z : 0, d = Math.hypot(dx, dz);
    const lep = (tx, tz, seb) => { const ex = tx - o.position.x, ez = tz - o.position.z, l = Math.hypot(ex, ez); if (l > 0.05) { const k = Math.min(l, seb * dt) / l; o.position.x += ex * k; o.position.z += ez * k; o.rotation.y = Math.atan2(ex, ez); } o.position.y = V.talaj(o.position.x, o.position.z); sz.halad(l > 0.05 ? seb : 0); };
    if (R.fazis === 'jon') {
      if (!c || (R.t > 22 && d > 30)) { R.fazis = 'szokik'; R.t = 0; this.buborek(R.F, vel(POCSAI.szokik), 3); R.o.kesz?.(false); }
      else if (d > 2.1) lep(c.x, c.z, d > 7 ? 4.2 : 1.6);
      else { R.fazis = 'beszel'; R.t = 0; sz.halad(0); zarAnim(sz, 'szid', 2.4); this.buborek(R.F, vel(POCSAI.erkezik), 2.6); }
    } else if (R.fazis === 'beszel') {
      if (c) { o.rotation.y = Math.atan2(dx, dz); if (d > 3.5) lep(c.x, c.z, 1.6); }
      if (R.t > 2.6 + R.sor * 2.9 && R.sor < 3) {
        const s = R.sor === 2 ? vel(POCSAI.kioktat.slice(2)) : POCSAI.kioktat[R.sor];
        zarAnim(sz, R.sor % 2 ? 'gesztikulal' : 'szid', 2.8); this.buborek(R.F, s, 3);
        R.sor++;
        if (R.sor === 3) R.o.kesz?.(true);
      }
      if (R.t > 2.6 + 3 * 2.9 + 0.5) { R.fazis = 'elmegy'; R.t = 0; this.buborek(R.F, vel(POCSAI.elmegy), 2.6); feloldAnim(sz); }
    } else {
      // elmegy (vagy feladta): vissza, ahonnan jött, aztán eltűnik
      lep(R.honnan.x, R.honnan.z, 1.7);
      if (R.t > 14 || Math.hypot(R.honnan.x - o.position.x, R.honnan.z - o.position.z) < 0.5) this._rendorKi(R);
    }
    sz.update(dt);
  }
  _rendorKi(R) {
    R.vege = true; const J = this.J;
    if (R.F.bub) J.cimkeTorol(R.F.bub);
    J.cimkeTorol(R.cimke); J.G?.kontaktTorol?.(R.obj);
    R.obj.removeFromParent(); R.sz.dispose?.();
    this.rendorok = this.rendorok.filter(x => x !== R);
  }

  // ---------------------------------------------------------------- képkocka
  update(dt, jatekosPoz) {
    const J = this.J, V = J.V;
    this._fr -= dt; if (this._fr <= 0) { this._fr = 0.4; this.frissit(); }
    for (const R of [...this.rendorok]) this._rendorUpdate(R, dt);
    for (const F of this.lista) {
      if (F.bub) { F.bubT -= dt; if (F.bubT <= 0) { J.cimkeTorol(F.bub); F.bub = null; } }
      F.koszT = Math.max(0, F.koszT - dt);
      const r = F.r; if (!r) {
        // harag: aki emlékszik rád, beszól, ha elmész mellette
        if (jatekosPoz && F.kulcs && (this.harag[F.kulcs] || 0) >= 1 && F.koszT <= 0 && F.obj.visible && !F.rendor) {
          const w = F.obj.getWorldPosition(_w);
          if (Math.hypot(w.x - jatekosPoz.x, w.z - jatekosPoz.z) < 3.2) { F.koszT = 50; this.reagal(F, 'harag', jatekosPoz); }
        }
        continue;
      }
      r.t += dt;
      for (const L of r.lepes) if (!L.kesz && r.t >= L.t) { L.kesz = true; try { L.f(); } catch (e) { console.error('[csiny]', e); } }
      const o = F.obj;
      // fordulás a forrás felé (vagy háttal)
      if (r.nez) {
        let cel = Math.atan2(r.nez.x - o.position.x, r.nez.z - o.position.z); if (r.nez.el) cel += Math.PI;
        let d = cel - o.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); o.rotation.y += d * Math.min(1, dt * 7);
      }
      // menekülés (csak a gyalogos: őt a reakció idejére mi mozgatjuk)
      if (r.menekul && F.n && r.menekul.mp > 0) {
        r.menekul.mp -= dt;
        let ax = o.position.x - r.src.x, az = o.position.z - r.src.z; const l = Math.hypot(ax, az) || 1; ax /= l; az /= l;
        const nx = o.position.x + ax * r.menekul.seb * dt, nz = o.position.z + az * r.menekul.seb * dt;
        if (!V.utk.inside(nx, nz, 0.3)) { o.position.x = nx; o.position.z = nz; }
        o.rotation.y = Math.atan2(ax, az);
        if (F.sz._csEredeti && F.sz.aktNev !== r.menekul.anim) { F.sz._csZar = 0; F.sz._csEredeti(r.menekul.anim); F.sz._csZar = most() + r.menekul.mp * 1000; }
        if (r.menekul.mp <= 0) { feloldAnim(F.sz); r.menekul = null; }
      }
      // ugrás ijedtében (csak a gyalogoson, a többi figura helyét a gazdája tartja)
      if (F.n) { r.hopT += dt; const h = r.hop * Math.max(0, Math.sin(Math.min(1, r.hopT / 0.32) * Math.PI)); o.position.y = V.talaj(o.position.x, o.position.z) + h; }
      if (r.t >= r.vege) {
        F.r = null; feloldAnim(F.sz);
        // a gazda rendszere a következő hívásával visszaveszi; ha nem hív (álló figura), a nyugalmi animáció
        if (!F.n) F.sz._csEredeti?.(r.elozo || 'all');
        if (F.n) F.n.var = 0.3;
      }
    }
  }
  /** Fut-e reakció (a próbának). */
  allapot() { return { figura: this.lista.length, reagal: this.lista.filter(F => F.r).length, harag: Object.keys(this.harag).length, rendor: this.rendorok.map(R => R.fazis) }; }
  dispose() { for (const R of [...this.rendorok]) this._rendorKi(R); for (const F of this.lista) { if (F.bub) this.J.cimkeTorol(F.bub); feloldAnim(F.sz); } }
}
const _w = new THREE.Vector3();
export { zarAnim };
