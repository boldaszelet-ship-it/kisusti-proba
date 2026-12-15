// Kisüsti — csak azt rajzoljuk, amit a játékos lát (2026-11-18, smooth-menet).
//
// Mit csinál magától (a jatek.js render-hurka képkockánként hívja: C.update(dt), a V.update / G.update UTÁN):
//  1. Frustum-vágás: a three.js hálónként vág a befoglaló gömb alapján — ez csak akkor hat, ha a háló kicsi.
//     Ezért a statikus kötegek és a példányolt csoportok (fű-, virág-, kőcsoport, szőlőtőke, kerítés) 48–128 m-es
//     csempékre bomlanak (vilag/kotegelo.js RETEG.ch); az árnyékkamera ugyanígy csak a keretébe eső csempéket rajzolja.
//  2. Takarás: az épületek tömör „doboz-takarók” (az ütközőjük alapterülete × a ereszig mért magasság, a világépítés
//     végén kiolvasva). Ami teljesen egy takaró mögött van a kamerából (statikus köteg, példánycsoport, szereplő),
//     nem rajzolódik. Konzervatív: csak akkor rejt, ha minden sugár a kamerából a tárgy befoglaló gömbjéig a dobozon megy át.
//  3. Portál a belső terekhez: a belső tér csak akkor rajzolódik, ha bent vagy, vagy ha egy ajtaja látszik.
//  4. Coop: a társjátékos részletes figurája csak a saját kamerád látóterében (vagy 20 m-en belül, az árnyéka miatt)
//     rajzolódik; 200 m-en túl sosem. Minden kliens a saját kamerájával dönt.
//
// API (egyszerű, a többi menet erre épít):
//   import { Culling } from './grafika/culling.js';
//   const C = new Culling({ scene, camera, V });          // V = epitVilag(...) eredménye (a V.ctx-ből olvassa a takarókat)
//   C.update();                                            // képkockánként, a render előtt (dt nélkül a saját órája)
//
//   // Sűrű növényzet / ismétlődő tárgy csempés példányolással (élő-világ menet):
//   const cs = C.csempes(parts, pontok, { csempe: 24, tav: 120, arnyek: false, nev: 'fu' });
//     parts:  [{ geo, mat }]                 — egy példány részei (mindegyikből csempénként egy InstancedMesh)
//     pontok: [[x, y, z, skala, ry], …]      — vagy Matrix4-ek tömbje
//     →  { csoport: THREE.Group, csempek: [{ halok, x, z, r }], dispose() }  — a jelenetbe kerül; frustum-, távolság- és
//        takarás-vágás automatikus. A wind/szél-shader csempénként ugyanazt az anyagot kapja (nincs újrafordítás).
//
//   // Belső tér (belső-tér menet):
//   const p = C.portal({ obj: belterGroup, ajtok: [{ x, y, z, nx, nz, w: 1.2, h: 2.2 }], bent: (cam) => bool, tav: 45 });
//     ajtó: középpont + kifelé mutató vízszintes normál (nx, nz) + méret. Láthatóság: bent(cam) VAGY (kint vagy, az ajtó
//     a látótérben van, tav-on belül, és nincs takaró mögött). p.lathato: az aktuális állapot; p.torol().
//
//   // Saját takaró (pl. új épület futás közben) és saját vágandó tárgy:
//   C.takaro(x0, x1, z0, z1, y0, y1);                     // tengelyhez igazított tömör doboz
//   C.figura(obj, { r: 1.2, h: 1.8 });                     // mozgó tárgy: takarás + 150 m-es távolság (a szereplőket magától megtalálja)
//
//   // Sok apró, mozdulatlan részből álló modell (díszlet, berendezés): anyagonként egy háló (kevesebb rajzhívás)
//   osszevon(group, { kiveve: o => bool })                // a group helyi terében; a kiveve-objektumok és utódaik maradnak
//
//   C.stat()  → { takarok, celok, takart, figurak, figuraRejtve, portalok, ms }
//
// Rejtés módja: a statikus kötegeknél mesh.visible (ezt senki más nem állítja), a szereplőknél a rétegük (layers 31-re):
// a játéklogika .visible-jét így nem írjuk felül. A takart tárgy árnyéka sem rajzolódik (a three.js az árnyékmenetben is
// a főkamera rétegeit nézi) — a takaró mögötti tárgy árnyéka jellemzően maga is a takaró mögé esik.
import * as THREE from 'three';
import { mergeItems } from '../vilag/betolto.js';

const REJT_RETEG = 31;            // ezen a rétegen semmi sem rajzolódik (a kamera a 0-t látja)
const TAKAR_RETEGEK = new Set(['epulet', 'kozep', 'kis', 'bokor', 'ablak']);
const H = {
  takaroTav: 140,                 // m: ennél távolabbi takarót nem vizsgálunk (a messzi ház kis szöget takar)
  celTav: 420,                    // m: ennél távolabbi célt nem vizsgálunk (a köd úgyis elnyeli)
  figuraMax: 200,                 // m: a szereplő ennél messzebb nem rajzolódik (a köd és a méret miatt pár pixel)
  tarsKozel: 20,                  // m: a társ ezen belül akkor is rajzolódik, ha nincs a látótérben (az árnyéka látszhat)
  minOldal: 3, minHossz: 4,       // m: takaró-alapterület minimuma (kerítés, oszlop nem takaró)
  eresz: 0.25,                    // m: a mért eresz alatt ennyivel (biztonsági sáv)
  szogSav: 0.004,                 // rad: a takaró szögtartományának szűkítése (kerekítés, kis rés)
};

const _v = new THREE.Vector3(), _s = new THREE.Sphere(), _m = new THREE.Matrix4();
const wrap = a => a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a;

export class Culling {
  constructor({ scene, camera, V = null }) {
    this.scene = scene; this.camera = camera; this.V = V;
    this.frustum = new THREE.Frustum(); this._pm = new THREE.Matrix4();
    this.takarok = [];       // {cx, cz, pts:[[x,z]×4], y0, y1}
    this.celok = [];         // statikus: {mesh, x, y, z, r}
    this.figurak = new Map(); // obj → {obj, r, h, halok, tars, rejtve}
    this.portalok = [];
    this.csempesek = [];
    this.be = true;
    this._scanT = 0; this._st = { takart: 0, figuraRejtve: 0, ms: 0 };
    if (V?.ctx) this._vilagbol(V.ctx);
  }

  // ------------------------------------------------------------ építés
  /** Takarók az épületekből (ütköző-alapterület × eresz) és a vágandó statikus hálók listája. */
  _vilagbol(ctx) {
    const t0 = performance.now();
    const ep = ctx.kot?.epuletek || [], utk = ctx.utk?.all || [];
    const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
    const LE = new THREE.Vector3(0, -1, 0);
    for (const c of utk) {
      if (c.t !== 0 && c.t !== 1) continue;
      if (c.belter || (c.h != null && c.h < 0)) continue;   // a belső tér padló-ütközője (h=-1) nem takaró
      let pts, cx, cz;
      if (c.t === 0) {
        const w = c.x1 - c.x0, d = c.z1 - c.z0;
        if (Math.min(w, d) < H.minOldal || Math.max(w, d) < H.minHossz) continue;
        cx = (c.x0 + c.x1) / 2; cz = (c.z0 + c.z1) / 2;
        pts = [[c.x0, c.z0], [c.x1, c.z0], [c.x1, c.z1], [c.x0, c.z1]];
      } else {
        if (Math.min(c.hx, c.hz) * 2 < H.minOldal || Math.max(c.hx, c.hz) * 2 < H.minHossz) continue;
        cx = c.cx; cz = c.cz;
        // helyi → világ (az Utkozok.obb forgatásának inverze)
        pts = [[-c.hx, -c.hz], [c.hx, -c.hz], [c.hx, c.hz], [-c.hx, c.hz]].map(([lx, lz]) => [cx + lx * c.c + lz * c.s_, cz - lx * c.s_ + lz * c.c]);
      }
      // a középpontot tartalmazó épület-objektum(ok)
      const jel = ep.filter(e => cx > e.bb.min.x && cx < e.bb.max.x && cz > e.bb.min.z && cz < e.bb.max.z);
      if (!jel.length) continue;
      let y1 = Infinity, y0 = Infinity, ok = true;
      for (const [px, pz] of pts) {
        // 0,4 m-rel a sarkon belül, felülről lefelé: az első találat a tető (az eresz) magassága
        const ix = px + (cx - px) * 0.4 / Math.max(0.4, Math.hypot(cx - px, cz - pz)) * 1.0, iz = pz + (cz - pz) * 0.4 / Math.max(0.4, Math.hypot(cx - px, cz - pz));
        let top = -Infinity;
        for (const e of jel) {
          ray.set(_v.set(ix, e.bb.max.y + 1, iz), LE);
          const h = ray.intersectObject(e.obj, true)[0];
          if (h) top = Math.max(top, h.point.y);
          y0 = Math.min(y0, e.bb.min.y);
        }
        if (top === -Infinity) { ok = false; break; }
        y1 = Math.min(y1, top);
      }
      if (!ok || y1 - y0 < 2.5) continue;
      // falpróba: oldalanként két ponton, két magasságban kívülről befelé lőtt sugárnak 0,9 m-en belül falat kell érnie
      // (a nyitott pajta, a stand teteje, a tornác nem tömör: az ilyen nem takaró)
      let tomor = true;
      for (let i = 0; i < 4 && tomor; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % 4];
        let nx = -(bz - az), nz = bx - ax; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
        const mx = (ax + bx) / 2, mz = (az + bz) / 2; if (nx * (mx - cx) + nz * (mz - cz) < 0) { nx = -nx; nz = -nz; }   // kifelé
        for (const k of [0.25, 0.75]) for (const hy of [(y0 + y1) / 2, y1 - 0.9]) {
          const ex = ax + (bx - ax) * k, ez = az + (bz - az) * k;
          ray.set(_v.set(ex + nx * 0.5, hy, ez + nz * 0.5), new THREE.Vector3(-nx, 0, -nz)); ray.far = 0.9;
          if (!jel.some(e => ray.intersectObject(e.obj, true).length)) { tomor = false; break; }
        }
      }
      ray.far = Infinity;
      if (!tomor) { this.nemTomor = (this.nemTomor || 0) + 1; continue; }
      this.takarok.push({ cx, cz, pts, y0, y1: y1 - H.eresz });
    }
    if (ctx.kot) ctx.kot.epuletek = [];   // a jelöltekre többé nincs szükség (memória)
    // statikus célok: a takarható rétegek hálói (köteg, példánycsoport)
    for (const c of ctx.lod?.list || []) {
      if (!TAKAR_RETEGEK.has(c.layer)) continue;
      for (const m of c.g.children) this._cel(m);
      for (const m of c.tg?.children || []) this._cel(m);   // a streamelt cella távoli proxyja (vilag/stream.js)
    }
    // streaming: a buborékba érő cella hálói célok lesznek, a lebontottak kiesnek
    const S = this.V?.stream;
    if (S) {
      S.hook.uj = (halok, layer) => { if (TAKAR_RETEGEK.has(layer)) for (const m of halok) this._cel(m); };
      S.hook.torol = halok => { const hs = new Set(halok); this.celok = this.celok.filter(c => !hs.has(c.mesh)); };
    }
    this.epitMs = Math.round(performance.now() - t0);
  }
  _cel(m) {
    if (!(m.isMesh)) return;
    const g = m.geometry;
    const bs = m.isInstancedMesh ? (m.boundingSphere || (m.computeBoundingSphere(), m.boundingSphere)) : (g.boundingSphere || (g.computeBoundingSphere(), g.boundingSphere));
    if (!bs) return;
    m.updateMatrixWorld(true);
    _s.copy(bs).applyMatrix4(m.matrixWorld);
    this.celok.push({ mesh: m, x: _s.center.x, y: _s.center.y, z: _s.center.z, r: _s.radius, takart: false });
  }

  /** Tengelyhez igazított tömör takaró-doboz. */
  takaro(x0, x1, z0, z1, y0, y1) {
    const t = { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, pts: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1 };
    this.takarok.push(t); return t;
  }
  /** Mozgó tárgy (szereplő, állat, jármű) regisztrálása: takarás + távolsági rejtés a rétegein keresztül. */
  figura(obj, o = {}) {
    if (this.figurak.has(obj)) return this.figurak.get(obj);
    const f = { obj, r: o.r ?? 1.2, h: o.h ?? 1.8, halok: [], tars: !!o.tars || !!obj.userData?.tars || /^tars:/.test(obj.name || ''), rejtve: false, _hT: 0 };
    this.figurak.set(obj, f); return f;
  }

  /**
   * Csempés példányolás: pontok → csempénként egy InstancedMesh részenként. A csempe befoglaló gömbje szűk, így a
   * kamera és az árnyékkamera frustum-vágása hat; tav: a csempe ennél messzebb nem rajzolódik.
   */
  csempes(parts, pontok, o = {}) {
    const S = o.csempe ?? 24, tav = o.tav ?? 150, arnyek = !!o.arnyek, nev = o.nev || 'csempes';
    const csoport = new THREE.Group(); csoport.name = nev + ':csempes';
    const tabla = new Map();
    const mx = [], q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const pt of pontok) {
      let m4;
      if (pt.isMatrix4) m4 = pt;
      else { const [x, y, z, s = 1, ry = 0] = pt; e.set(0, ry, 0); q.setFromEuler(e); m4 = new THREE.Matrix4().compose(p.set(x, y, z), q, sc.setScalar(s)); }
      const x = m4.elements[12], z = m4.elements[14], k = Math.floor(x / S) + ':' + Math.floor(z / S);
      let a = tabla.get(k); if (!a) tabla.set(k, a = []); a.push(m4);
      mx.push(m4);
    }
    const csempek = [];
    for (const [k, lista] of tabla) {
      const [i, j] = k.split(':').map(Number), halok = [];
      for (const pt of parts) {
        const im = new THREE.InstancedMesh(pt.geo, pt.mat, lista.length);
        lista.forEach((m4, n) => im.setMatrixAt(n, m4));
        im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
        im.castShadow = arnyek; im.receiveShadow = true; im.matrixAutoUpdate = false; im.name = nev + ':' + k;
        csoport.add(im); halok.push(im);
      }
      const cs = { halok, x: (i + 0.5) * S, z: (j + 0.5) * S, r: S * 0.7072, tav, g: null };
      csempek.push(cs);
    }
    this.scene.add(csoport);
    csoport.updateMatrixWorld(true);
    // a cél visszamutat a csempére: a csempe tav-ja (az Idojaras képkockánként rövidíti) a frissítésben rejt
    for (const cs of csempek) for (const h of cs.halok) { this._cel(h); this.celok[this.celok.length - 1].cs = cs; }
    const ered = { csoport, csempek, n: mx.length, dispose: () => {
      csoport.removeFromParent();
      const hs = new Set(csempek.flatMap(c => c.halok));
      this.celok = this.celok.filter(c => !hs.has(c.mesh));
      this.csempesek = this.csempesek.filter(x => x !== ered);
      for (const h of hs) h.dispose();
    } };
    this.csempesek.push(ered);
    return ered;
  }

  /** Belső tér portállal (lásd a fejlécet). */
  portal(o) {
    const p = { obj: o.obj, ajtok: (o.ajtok || []).map(a => ({ ...a, r: Math.hypot(a.w ?? 1.2, a.h ?? 2.2) / 2 + 0.2 })), bent: o.bent || (() => false), tav: o.tav ?? 45, lathato: true };
    p.torol = () => { this.portalok = this.portalok.filter(x => x !== p); p.obj.visible = true; };
    this.portalok.push(p); return p;
  }

  // ------------------------------------------------------------ képkockánként
  update(dt) {
    const t0 = performance.now();
    if (dt == null) { dt = this._t ? Math.min(0.25, (t0 - this._t) / 1000) : 0; } this._t = t0;
    // a távoli fák példánylistája (vilag/erdo5.js): a látógúlából; kikapcsolt cullingnál mind
    this._fak ||= this.V?.ctx?.fak || null;
    if (!this.be) { this._fak?.tavoli(null, this.camera); for (const p of this.portalok) p.obj.visible = p.lathato = true; return; }
    const cam = this.camera; cam.updateMatrixWorld();
    this._pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this._pm);
    this._fak?.tavoli(this.frustum, cam);
    const C = cam.position;
    // 1. a közeli takarók nézeti adatai (szögtartomány, távolság)
    const nez = this._nez ||= [];
    nez.length = 0;
    if (this.be) for (const t of this.takarok) {
      const dx0 = t.cx - C.x, dz0 = t.cz - C.z;
      if (dx0 * dx0 + dz0 * dz0 > H.takaroTav * H.takaroTav) continue;
      if (C.y > t.y1 + 30) continue;
      const v = this._takaroNezet(t, C); if (v) nez.push(v);
    }
    // 2. statikus célok
    let takart = 0, minD = Infinity;
    for (const v of nez) minD = Math.min(minD, v.dmax);
    const gula = this.frustum;
    for (const c of this.celok) {
      let rejt = false;
      // csempe-látótáv (cs.tav; ködben/esőben az Idojaras rövidíti): a csempe középpontja dönt
      const cs = c.cs;
      if (cs && cs.tav > 0) { const dx = cs.x - C.x, dz = cs.z - C.z; if (dx * dx + dz * dz > cs.tav * cs.tav) rejt = true; }
      if (!rejt && nez.length && c.mesh.parent?.visible !== false) {
        const dx = c.x - C.x, dz = c.z - C.z, d = Math.sqrt(dx * dx + dz * dz) - c.r;
        // csak a látógúlában lévő és a legközelebbi takarónál távolabbi cél (a gúlán kívülit a three.js úgyis vágja;
        // ott a háló marad látható, hogy az árnyéka megmaradjon)
        if (d > minD) { _s.center.set(c.x, c.y, c.z); _s.radius = c.r; if (gula.intersectsSphere(_s)) rejt = this._takart(nez, C, c.x, c.y, c.z, c.r); }
      }
      if (rejt !== c.takart) { c.takart = rejt; c.mesh.visible = !rejt; }
      if (rejt) takart++;
    }
    // 3. szereplők: 1 mp-enként felderítés (Szereplo-figurák: userData.mixer; társak: userData.tars)
    this._scanT -= dt;
    if (this._scanT <= 0) { this._scanT = 1; this._felderit(); }
    let fr = 0;
    for (const f of this.figurak.values()) {
      const o = f.obj;
      if (!o.parent) { this._figuraLathato(f, true); this.figurak.delete(o); continue; }
      o.getWorldPosition(_v); _v.y += f.h * 0.5;
      const dx = _v.x - C.x, dz = _v.z - C.z, d = Math.hypot(dx, dz);
      let rejt = d > H.figuraMax;
      if (!rejt && f.tars && d > H.tarsKozel) { _s.center.copy(_v); _s.radius = f.r; rejt = !this.frustum.intersectsSphere(_s); }
      if (!rejt && nez.length && d > 2) rejt = this._takart(nez, C, _v.x, _v.y, _v.z, f.r);
      this._figuraLathato(f, !rejt);
      if (rejt) fr++;
    }
    // 4. portálok
    for (const p of this.portalok) p.obj.visible = p.lathato = this._portalLathato(p, C, nez);
    this._st.takart = takart; this._st.figuraRejtve = fr;
    this._st.ms = this._st.ms * 0.9 + (performance.now() - t0) * 0.1;
  }

  _felderit() {
    for (const o of this.scene.children) {
      if (this.figurak.has(o)) continue;
      if (o.userData?.mixer || o.userData?.tars || /^tars:/.test(o.name || '')) this.figura(o);
    }
    // a hálólista frissítése (kézbe vett tárgy, ruhacsere)
    for (const f of this.figurak.values()) { const hs = []; f.obj.traverse(m => { if (m.isMesh || m.isLine || m.isPoints) hs.push(m); }); if (f.rejtve) { for (const m of hs) if (!f.halok.includes(m)) { m.userData._cullL = m.layers.mask; m.layers.set(REJT_RETEG); } } f.halok = hs; }
  }
  _figuraLathato(f, lat) {
    if (f.rejtve === !lat) return;
    f.rejtve = !lat;
    for (const m of f.halok) {
      if (!lat) { m.userData._cullL = m.layers.mask; m.layers.set(REJT_RETEG); }
      else if (m.userData._cullL != null) { m.layers.mask = m.userData._cullL; m.userData._cullL = null; }
    }
  }

  _portalLathato(p, C, nez) {
    if (p.bent(C)) return true;
    for (const a of p.ajtok) {
      const dx = C.x - a.x, dz = C.z - a.z;
      if (dx * dx + dz * dz > p.tav * p.tav) continue;
      if (dx * (a.nx ?? 0) + dz * (a.nz ?? 0) < -0.05) continue;     // az ajtó mögül (oldalról / hátulról) nem látszik be
      _s.center.set(a.x, a.y, a.z); _s.radius = a.r;
      if (!this.frustum.intersectsSphere(_s)) continue;
      if (nez.length && this._takart(nez, C, a.x, a.y, a.z, a.r, p.sajat)) continue;
      return true;
    }
    return false;
  }

  /** A takaró a kamerából: szögtartomány (a középponti irányhoz képest), közeli és távoli távolság. */
  _takaroNezet(t, C) {
    // a kamera a takaró alapterületén belül (vagy 0,5 m-en belül): nem takar
    const ref = Math.atan2(t.cz - C.z, t.cx - C.x);
    let amin = Infinity, amax = -Infinity, dmax = 0;
    for (const [x, z] of t.pts) {
      const a = wrap(Math.atan2(z - C.z, x - C.x) - ref);
      amin = Math.min(amin, a); amax = Math.max(amax, a);
      dmax = Math.max(dmax, Math.hypot(x - C.x, z - C.z));
    }
    const dmin = szakaszTav(t.pts, C.x, C.z);
    if (dmin < 0.5 || amax - amin > Math.PI * 0.95) return null;
    return { t, ref, amin: amin + H.szogSav, amax: amax - H.szogSav, dmin, dmax };
  }
  /** Teljesen takarja-e valamelyik takaró a (x,y,z,r) gömböt a C pontból. */
  _takart(nez, C, x, y, z, r) {
    const dx = x - C.x, dz = z - C.z, dt = Math.hypot(dx, dz);
    if (dt > H.celTav || dt <= r + 0.5) return false;
    const hw = Math.asin(Math.min(1, r / dt)), ang = Math.atan2(dz, dx);
    const ttop = y + r, tbot = y - r, dn = dt - r, df = dt + r;
    // a gömb legmeredekebb és leglaposabb sugara (függőleges meredekség = magasság / vízszintes táv)
    const sMax = ttop >= C.y ? (ttop - C.y) / dn : (ttop - C.y) / df;
    const sMin = tbot <= C.y ? (tbot - C.y) / dn : (tbot - C.y) / df;
    for (const v of nez) {
      if (dn <= v.dmax) continue;                        // a cél nincs teljesen a takaró mögött
      const a = wrap(ang - v.ref);
      if (a - hw < v.amin || a + hw > v.amax) continue;   // oldalt kilóg
      const t = v.t;
      // a sugár a takaró alapterületén [dmin, dmax] között halad át: ott a teteje alatt és az alja felett kell lennie
      if (C.y + sMax * v.dmin > t.y1 || C.y + sMax * v.dmax > t.y1) continue;
      if (C.y + sMin * v.dmin < t.y0 || C.y + sMin * v.dmax < t.y0) continue;
      return true;
    }
    return false;
  }

  /** Mérés: a culling állapota. */
  stat() {
    return { takarok: this.takarok.length, celok: this.celok.length, takart: this._st.takart, figurak: this.figurak.size, figuraRejtve: this._st.figuraRejtve,
      nemTomor: this.nemTomor || 0, portalok: this.portalok.length, csempes: this.csempesek.length, ms: Math.round(this._st.ms * 100) / 100, epitMs: this.epitMs };
  }
  /** Ki-be kapcsolás (méréshez / hibakereséshez): kikapcsolva minden látszik. */
  kapcsol(be) {
    this.be = be;
    if (!be) { for (const c of this.celok) { c.takart = false; c.mesh.visible = true; } for (const f of this.figurak.values()) this._figuraLathato(f, true); }
  }
}

/** Pont távolsága a (konvex) sokszög kerületétől; ha belül van, 0. */
function szakaszTav(pts, x, z) {
  let min = Infinity, bent = true;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
    const ex = bx - ax, ez = bz - az, l2 = ex * ex + ez * ez;
    const k = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
    min = Math.min(min, Math.hypot(ax + ex * k - x, az + ez * k - z));
    if ((ex * (z - az) - ez * (x - ax)) < 0) bent = false;
  }
  // a körüljárási irány ismeretlen: a belső pont minden élnél ugyanazon az oldalon van
  if (bent) return 0;
  let bent2 = true;
  for (let i = 0; i < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length]; if (((bx - ax) * (z - az) - (bz - az) * (x - ax)) > 0) bent2 = false; }
  return bent2 ? 0 : min;
}

/**
 * Statikus összevonás: a group mozdulatlan hálóit anyagonként (és árnyékvetés szerint) egy hálóba vonja, a group helyi
 * terében. A SkinnedMesh, InstancedMesh, átlátszó-0 (célzó) háló, és a kiveve(o) === true objektum (utódaival) marad.
 * Visszaadja a groupot (helyben módosítva). Rajzhívás: n apró háló → anyagszám.
 */
export function osszevon(group, o = {}) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const csoport = new Map(), torol = [];
  const bejar = (obj) => {
    if (obj !== group && o.kiveve?.(obj)) return;
    for (const ch of [...obj.children]) bejar(ch);
    if (!obj.isMesh || obj.isSkinnedMesh || obj.isInstancedMesh || !obj.visible || Array.isArray(obj.material)) return;
    if (obj.material.transparent && obj.material.opacity === 0) return;
    if (obj.material.vertexColors) return;   // a csúcsszínt a mergeItems itt nem viszi át
    if (obj.morphTargetInfluences || obj.geometry.morphAttributes?.position) return;
    const k = obj.material.uuid + '|' + (obj.castShadow ? 1 : 0) + '|' + (obj.receiveShadow ? 1 : 0) + '|' + (obj.geometry.attributes.uv ? 1 : 0);
    let c = csoport.get(k); if (!c) csoport.set(k, c = { mat: obj.material, cast: obj.castShadow, rec: obj.receiveShadow, items: [] });
    c.items.push({ geo: obj.geometry, m: new THREE.Matrix4().multiplyMatrices(inv, obj.matrixWorld) });
    torol.push(obj);
  };
  bejar(group);
  let n = 0;
  for (const c of csoport.values()) {
    if (c.items.length < 2) { const i = torol.findIndex(t => t.geometry === c.items[0].geo && t.material === c.mat); if (i >= 0) torol.splice(i, 1); continue; }
    const me = new THREE.Mesh(mergeItems(c.items, false), c.mat);
    me.castShadow = c.cast; me.receiveShadow = c.rec; me.name = 'osszevont'; group.add(me); n++;
  }
  for (const t of torol) t.removeFromParent();
  // üres segédcsoportok eltávolítása
  const ures = []; group.traverse(x => { if (x !== group && !x.isMesh && x.children.length === 0 && x.type === 'Group') ures.push(x); });
  for (const u of ures) u.removeFromParent();
  group.userData.osszevonva = { halo: n, elotte: torol.length + n };
  return group;
}
