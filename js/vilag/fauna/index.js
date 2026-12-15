// Kisüsti — állatok: viselkedés, napi ritmus, vadászat, cellás fel- és leépítés (2026-11-29).
//
//   const fa = new Fauna(J, V)          // J.elet.fauna (a FaluElet építi)
//   fa.update(dt, { ora, eso })         // képkockánként
//   fa.cellaBe(i, j) / fa.cellaKi(i, j) // a világ-streaming hívhatja; amíg fa.auto igaz, a játékos körül maga csinálja
//   fa.talal(ray, tav) → {id, faj, pont, tav} · fa.sebez(id, seb, honnan) → {faj, halott, vedett} · fa.zaj(x, z, ero, ok)
//
// Fajok: kutya, macska, magyar szürke tehén, kecske, tyúk, kakas (háziállat, FIX), őz, mezei nyúl, gólya (vad, a talajból
// cellánként sorsolva). Minden állat EGY SkinnedMesh (fauna/rig.js), a mozgást a Mozgato (fauna/mozgas.js) rajzolja; ez a
// fájl dönti el, mit csinál: hova megy, milyen gyorsan, és milyen pózban (legel, fekszik, ugat, menekül, repül, halott).
//
// Viselkedés röviden:
//  · napi ritmus: a tyúk este beül az ól elé, hajnalban a kakas kukorékol; a tehén délben és éjjel fekszik és kérődzik;
//    a kutya délután szundít, éjjel alszik (de felriad); a macska nappal napozik, este cserkél; az őz hajnalban és
//    alkonyatkor kijön az erdőből a mezőre legelni, napközben az erdőszélen fekszik; a gólya nappal a réten lépked.
//  · menekülés: fajonként más távolságból a gyalogos játékostól (felTav) és a mozgó autótól (felKocsi, a falusi
//    autóktól és a járőrtől is); az őz vágtában az erdő felé, a nyúl cikcakkban, a tyúk szárnyát csapkodva, a gólya felszáll.
//  · a kutya: az idegent (a játékost a más udvarán) megugatja a kerítésig; az elhaladó autót egy darabon kergeti;
//    a JÁRŐRT is megugatja — és ez játékmenet: ha a közeledben ugat egy kutya a járőrre, vagy a tanyához közelít
//    járőr, Bodri szól (felirat + `fauna:figyelmeztet` esemény).
//  · a háziállat követi a gazdát: Bodri a tanyán kísér, és ha megállsz, melléd fekszik; a szomszéd és a kocsma kutyája a
//    közelben járó falusi gyalogos nyomába szegődik.
//  · a lövés és a sziréna: a madarak felrebbennek (a földi varjúcsapatok is), a vad elmenekül, a kutyák ugatnak.
//  · vadászat: az őz és a nyúl elejthető (Zsuzsi, Sólyom); a háziállat és a gólya nem pusztul el — felsír, sántítva
//    elmenekül, a falu megtudja (botrány).
import * as THREE from 'three';
import { fajGeo, KUTYA_VALTOZAT } from './fajok.js';
import { peldany } from './rig.js';
import { Mozgato, MOZGAS } from './mozgas.js';
import { FAJ, FIX, MEZO, ERDO, LAKOTT, CELLA, cellaKulcs, cellaIdx, cellaRnd } from './helyek.js';
import { felulet, vizben } from '../terep.js';
import { F } from '../adat.js';
import { HalUgras } from './halugras.js';

const TAU = Math.PI * 2;
const szog = a => Math.atan2(Math.sin(a), Math.cos(a));
const kozel = (a, b, k) => a + (b - a) * k;
const R_BE = 170, R_KI = 235;        // cellák a játékos körül
const L_ARNYEK = 55, L_LATHATO = 175; // árnyékot vet / látható (m)
const VALTOZATOK = { kutya: KUTYA_VALTOZAT.length, macska: 3, kecske: 2, oz: 3, tyuk: 4 };

let _id = 0;

export class Fauna {
  constructor(J, V, scene = J.scene) {
    this.J = J; this.V = V; this.scene = scene;
    this.lista = []; this.cellak = new Map(); this.auto = true; this.be = true;
    this.elejtve = new Set(); this._nap = null;
    this.stat = { epitve: 0, bontva: 0, menekules: 0, ugatas: 0, figyelmeztetes: 0, kerget: 0, kovet: 0, felrebben: 0, talalat: 0, elejtve: 0, vedettTalalat: 0, kukorekol: 0, zaj: 0, kutyaJon: 0, tyukMenekul: 0 };
    this.ora = 12; this.eso = 0;
    this._acc = 0; this._sz = 0; this._frame = 0; this._figyT = -1e9; this.t = 0;
    this._p = new THREE.Vector3(); this._pp = null; this._pSeb = 0; this._pAll = 0;
    this._fr = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._s = new THREE.Sphere(); this._v = new THREE.Vector3(); this._w = new THREE.Vector3();
    this._autok = []; this._jarorok = []; this._gyalogosok = []; this._zajok = [];
    this._cpv = new Map();   // NPC-autók előző helye (sebesség)
    this.hal = new HalUgras(J, scene);   // hal a holtágban: kiugrik, csobban
  }

  // ================================================================== cellák
  /** A cella állatai (FIX + VAD), ha még nincs felépítve. */
  cellaBe(i, j) {
    const k = cellaKulcs(i, j); if (this.cellak.has(k)) return this.cellak.get(k);
    const lista = [];
    FIX.forEach((A, fi) => {
      const [ci, cj] = cellaIdx(A.kozep[0], A.kozep[1]); if (ci !== i || cj !== j) return;
      const db = A.db || 1;
      let kozep = A.kozep;
      if (A.keres) kozep = this._keres(A.kozep[0], A.kozep[1], A.keres, A.faj === 'tehen' || A.faj === 'kecske') || A.kozep;
      for (let n = 0; n < db; n++) {
        const id = `fix:${fi}:${n}`; if (this.elejtve.has(id)) continue;
        const h = this._hely(kozep[0], kozep[1], A.sugar * 0.8, A.faj === 'tehen' ? 1.2 : 0.4) || kozep;
        const a = this._uj(A.faj, A.v ?? n, h[0], h[1], { id, otthon: { x: kozep[0], z: kozep[1], r: A.sugar }, A });
        lista.push(a);
      }
    });
    for (const s of this._vadSors(i, j)) {
      if (this.elejtve.has(s.id)) continue;
      lista.push(this._uj(s.faj, s.v, s.x, s.z, s));
    }
    this.cellak.set(k, lista); this.stat.epitve++;
    return lista;
  }
  /** A cella állatainak bontása (a halottaké is). */
  cellaKi(i, j) {
    const k = cellaKulcs(i, j), lista = this.cellak.get(k); if (!lista) return;
    for (const a of lista) this._torol(a);
    this.cellak.delete(k); this.stat.bontva++;
  }
  _cellakFrissit(p) {
    const [pi, pj] = cellaIdx(p.x, p.z), n = Math.ceil(R_BE / CELLA);
    for (let i = pi - n; i <= pi + n; i++) for (let j = pj - n; j <= pj + n; j++) {
      const cx = (i + 0.5) * CELLA, cz = (j + 0.5) * CELLA;
      if (Math.hypot(cx - p.x, cz - p.z) < R_BE) this.cellaBe(i, j);
    }
    for (const k of [...this.cellak.keys()]) {
      const [i, j] = k.split(',').map(Number), cx = (i + 0.5) * CELLA, cz = (j + 0.5) * CELLA;
      if (Math.hypot(cx - p.x, cz - p.z) > R_KI) this.cellaKi(i, j);
    }
  }
  /** A cella vadja a talajból: őz (erdő és mező is kell), nyúl (mező), gólya (rét, lucerna, szántó; a folyó mentén gyakrabban). */
  _vadSors(i, j) {
    const R = cellaRnd(i, j, 1), x0 = i * CELLA, z0 = j * CELLA, mezo = [], erdo = [], gol = [];
    let lakott = 0, viz = 0;
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      const x = x0 + (a + 0.25 + R() * 0.5) * CELLA / 4, z = z0 + (b + 0.25 + R() * 0.5) * CELLA / 4, f = felulet(x, z);
      if (vizben(x, z)) { viz++; continue; }
      if (LAKOTT.has(f) || this.V.utk?.inside?.(x, z, 3)) lakott++;
      else if (f === ERDO) erdo.push([x, z]);
      else if (MEZO.has(f)) { mezo.push([x, z]); if (f === F.RET || f === F.LUCERNA || f === F.SZANTO || f === F.TARLO) gol.push([x, z]); }
    }
    const out = [], cx = x0 + CELLA / 2, cz = z0 + CELLA / 2;
    if (lakott >= 2 || Math.hypot(cx, cz) < 75) return out;   // a tanya és a falu: háziállat-terület
    const pick = L => L[Math.floor(R() * L.length)];
    if (erdo.length && mezo.length >= 2 && R() < 0.6) {
      const L = pick(mezo), Rj = pick(erdo), db = 2 + (R() < 0.45 ? 1 : 0);
      for (let n = 0; n < db; n++) out.push({ faj: 'oz', v: n === 0 && R() < 0.6 ? 0 : 1 + n, x: Rj[0] + (R() - 0.5) * 4, z: Rj[1] + (R() - 0.5) * 4, id: `v:${i},${j}:oz${n}`,
        legelo: { x: L[0], z: L[1] }, rejtek: { x: Rj[0], z: Rj[1] }, otthon: { x: L[0], z: L[1], r: 14 } });
    }
    if (mezo.length >= 3 && R() < 0.55) {
      const db = 1 + (R() < 0.4 ? 1 : 0);
      for (let n = 0; n < db; n++) { const P = pick(mezo); out.push({ faj: 'nyul', v: 0, x: P[0], z: P[1], id: `v:${i},${j}:ny${n}`, otthon: { x: P[0], z: P[1], r: 10 } }); }
    }
    const folyo = Math.abs(cx - 385) < 140;
    if (gol.length >= 2 && R() < (folyo ? 0.45 : 0.18)) {
      const P = pick(gol), db = 1 + (R() < 0.5 ? 1 : 0);
      for (let n = 0; n < db; n++) out.push({ faj: 'golya', v: 0, x: P[0] + n * 3, z: P[1] + n * 2, id: `v:${i},${j}:go${n}`, otthon: { x: P[0], z: P[1], r: 18 } });
    }
    return out.filter(s => this._szabad(s.x, s.z, 0.6));
  }

  // ================================================================== példányok
  _uj(faj, v, x, z, o = {}) {
    const G = fajGeo(faj, v % (VALTOZATOK[faj] || 1));
    const R = peldany(G), M = new Mozgato(R, faj, Math.random());
    const obj = new THREE.Group(); obj.name = 'allat:' + faj; obj.add(R.mesh);
    const sc = faj === 'tehen' ? 0.95 + Math.random() * 0.1 : 0.92 + Math.random() * 0.16;
    obj.scale.setScalar(sc);
    obj.position.set(x, this.V.talaj(x, z), z); obj.rotation.y = Math.random() * TAU;
    this.scene.add(obj);
    this.V.stream?.alvok?.felvesz(obj, { be: L_LATHATO + 15, ki: L_LATHATO + 55 });   // a streaming-buborék: messze alszik (jelenetből ki, GPU-puffer el)
    const P = FAJ[faj];
    const a = { id: o.id || 'u:' + (++_id), faj, v, P, obj, R, M, sc, A: o.A || null, nev: o.A?.nev || null,
      otthon: o.otthon || { x, z, r: 6 }, legelo: o.legelo || null, rejtek: o.rejtek || null,
      hp: P.hp, all: 'pihen', t: Math.random() * 3, yaw: obj.rotation.y, v: 0, cel: null, celV: 0,
      menekulT: 0, fx: 0, fz: 0, ugatT: 0, ugatHang: 0, kovetT: 0, gazdaNpc: null, sebzettT: 0, halottT: 0, repul: null,
      animAcc: 0, lathato: true, d: 0, kergetT: 0, kergetHutes: 0, kivT: 0 };
    a.M.cel.fek = 0;
    this.lista.push(a);
    return a;
  }
  /** Próbához / sztorihoz: egy állat egy helyre (nem cellához kötött; fa.torol(a)-val vihető el). */
  uj(faj, x, z, o = {}) { const a = this._uj(faj, o.v ?? 0, x, z, { otthon: { x, z, r: o.r ?? 6 }, ...o }); (this._kulon ||= []).push(a); return a; }
  torol(a) { this._torol(a); }
  _torol(a) {
    a.obj.removeFromParent(); this.V.stream?.alvok?.ki(a.obj); a.R.mesh.skeleton?.dispose?.();
    const i = this.lista.indexOf(a); if (i >= 0) this.lista.splice(i, 1);
  }
  get(id) { return this.lista.find(a => a.id === id) || null; }

  _szabad(x, z, r = 0.5) { return !vizben(x, z) && !this.V.utk?.inside?.(x, z, r); }
  _hely(cx, cz, r, kor = 0.4) {
    for (let k = 0; k < 20; k++) {
      const a = Math.random() * TAU, d = Math.sqrt(Math.random()) * r, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
      if (this._szabad(x, z, kor)) return [x, z];
    }
    return null;
  }
  /** Szabad legelő (mező-talaj, nem épület, nem víz) a pont körül r m-en belül, spirálban. */
  _keres(cx, cz, r, mezo = true) {
    for (let d = 0; d <= r; d += 4) for (let k = 0; k < Math.max(1, d * 0.8); k++) {
      const a = k / Math.max(1, d * 0.8) * TAU, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
      if (!this._szabad(x, z, 3)) continue;
      if (mezo && !MEZO.has(felulet(x, z)) && felulet(x, z) !== F.GAZOS) continue;
      return [x, z];
    }
    return null;
  }

  // ================================================================== külső ingerek
  /** Zaj (lövés, sziréna, robbanás): ero 0..1 → hatótáv 15 + 90·ero m. */
  zaj(x, z, ero = 1, ok = 'zaj') {
    const r = 15 + 90 * ero; this.stat.zaj++;
    this._zajok.push({ x, z, r, ok, t: this.t });
    for (const a of this.lista) {
      if (a.all === 'halott') continue;
      const d = Math.hypot(a.obj.position.x - x, a.obj.position.z - z); if (d > r * (a.P.tip === 'vad' || a.P.tip === 'golya' ? 1 : 0.6)) continue;
      if (a.P.tip === 'kutya') { if (a.all !== 'kovet') this._ugat(a, x, z, 3); }
      else if (a.P.tip === 'golya') this._felszall(a, x, z);
      else this._menekul(a, x, z, a.P.tip === 'legelo' ? 3 : 4 + Math.random() * 3);
    }
    this.J.elet?.madarak?.riaszt?.(x, z, r * 1.2);
  }
  /** Fegyver: a sugárhoz legközelebbi eltalált állat (élő vagy holt test nem; a test- és a fejgömb). */
  talal(ray, tav = 150) {
    let best = null;
    for (const a of this.lista) {
      if (!a.obj.visible || a.all === 'halott') continue;
      const o = a.obj.position, dd = this._v.copy(o).sub(ray.origin).length(); if (dd > tav + 3) continue;
      a.obj.updateMatrixWorld(true);
      const madar = !!MOZGAS[a.faj].madar;
      const gombok = madar ? [['test', a.P.test], ['fej', a.P.fej]] : [['mell', a.P.test], ['med', a.P.test * 0.95], ['fej', a.P.fej]];
      for (const [b, r] of gombok) {
        a.R.b[b].getWorldPosition(this._s.center); this._s.radius = r * a.sc;
        const hit = ray.intersectSphere(this._s, this._w);
        if (!hit) continue;
        const t = hit.distanceTo(ray.origin);
        if (t <= tav && (!best || t < best.tav)) best = { id: a.id, faj: a.faj, pont: hit.clone(), tav: t };
      }
    }
    return best;
  }
  /** Fegyver: seb életerő-levonás; honnan: {x, z} a lövő helye. */
  sebez(id, seb, honnan = null) {
    const a = this.get(id); if (!a || a.all === 'halott') return null;
    this.stat.talalat++;
    const hx = honnan?.x ?? a.obj.position.x, hz = honnan?.z ?? a.obj.position.z;
    const hat = this.J.csiny?.hat, p = a.obj.position;
    if (a.P.vedett) {
      this.stat.vedettTalalat++;
      a.sebzettT = 25;
      if (a.P.tip === 'tyuk' || a.P.tip === 'golya') hat?.froccs?.({ x: p.x, y: p.y + 0.3, z: p.z }, 6, a.faj === 'golya' ? 0xf2f0ea : 0xf1ece0, 1, { fel: 1.6, mp: 1.8, grav: 0.12 });
      if (a.P.tip === 'kutya') this.J.hang?.play?.('kutya', { pos: a.obj, vol: 0.8, pitch: 1.6 });
      if (a.P.tip === 'tyuk') this.J.hang?.play?.('tyuk', { pos: a.obj, vol: 1, pitch: 1.3 });
      if (a.P.tip === 'golya') this._felszall(a, hx, hz); else this._menekul(a, hx, hz, 8);
      try { this.J.csiny?._botrany?.(a.faj === 'golya' ? 4 : 3, 'allat', { x: p.x, z: p.z }); } catch (e) { /* */ }
      if (!this._botranyUzenve) { this._botranyUzenve = true; this.J.uzen?.(a.faj === 'golya' ? 'Gólyára lőttél. Ezt Kisüstfalván senki nem fogja elfelejteni.' : 'Valakinek a jószágát lőtted meg. A falu beszélni fog.'); }
      return { faj: a.faj, halott: false, vedett: true };
    }
    a.hp -= seb;
    if (a.hp <= 0) {
      a.all = 'halott'; a.v = 0; a.M.v = 0; a.M.cel.halott = 1; a.halottT = 0; for (const k in a.M.cel) if (k !== 'halott') a.M.cel[k] = 0;
      this.elejtve.add(a.id); this.stat.elejtve++;
      return { faj: a.faj, halott: true, vedett: false };
    }
    a.sebzettT = 40; this._menekul(a, hx, hz, 10);
    return { faj: a.faj, halott: false, vedett: false };
  }

  // ================================================================== frissítés
  update(dt, o = {}) {
    if (!this.be) return;
    dt = Math.min(dt, 0.1); this.t += dt; this._frame++;
    const J = this.J, V = this.V;
    this.ora = o.ora ?? this.ora; this.eso = o.eso ?? this.eso;
    const nap = J.E?.day?.() ?? null; if (nap !== this._nap) { if (this._nap != null) this.elejtve.clear(); this._nap = nap; }
    const p = J.jatekosPoz?.() || J.camera.position, vezet = !!J.jarmuvek?.vezet;
    // a játékos sebessége
    if (this._pp) { const s = Math.hypot(p.x - this._pp.x, p.z - this._pp.z) / Math.max(dt, 1e-3); this._pSeb = kozel(this._pSeb, s, Math.min(1, dt * 6)); }
    this._pp = this._pp || new THREE.Vector3(); this._pp.copy(p);
    this._pAll = this._pSeb < 0.3 ? this._pAll + dt : 0;
    this._acc -= dt;
    if (this._acc <= 0) {
      this._acc = 0.5;
      if (this.auto) this._cellakFrissit(p);
      this._kornyezet(dt);
    }
    this._zajok = this._zajok.filter(z => this.t - z.t < 4);
    this.hal.update(dt);
    const cam = J.camera; cam.updateMatrixWorld();
    this._fr.setFromProjectionMatrix(this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const ctx = { p, vezet, gyalog: !vezet, pSeb: this._pSeb, ora: this.ora, ej: this.ora < 5.2 || this.ora > 20.8, cam: cam.position };
    for (let i = this.lista.length - 1; i >= 0; i--) {
      const a = this.lista[i];
      if (a.all === 'halott') { a.halottT += dt; if (a.halottT > 240) { this._torol(a); continue; } }
      a.d = Math.hypot(a.obj.position.x - ctx.cam.x, a.obj.position.z - ctx.cam.z);
      this._viselkedes(a, dt, ctx);
      // takarás és részletesség: messze nem látszik, közepes távon nincs árnyék, a látógúlán kívül nem mozog a csontváz
      const lat = a.d < L_LATHATO; a.obj.visible = lat; if (!lat) continue;
      a.R.mesh.castShadow = a.d < L_ARNYEK;
      this._s.center.copy(a.obj.position); this._s.center.y += 0.5; this._s.radius = 1.8;
      const kepen = this._fr.intersectsSphere(this._s);
      a.animAcc += dt;
      const lepes = a.d < 40 ? 1 : a.d < 90 ? 2 : 4;
      if (kepen && (this._frame + i) % lepes === 0) { a.M.update(a.animAcc); a.animAcc = 0; }
    }
  }

  /** Félmásodpercenként: a környék autói, járőrei, gyalogosai, a szirénák. */
  _kornyezet() {
    const J = this.J, npc = J.npc?.lista || [];
    this._autok.length = 0; this._jarorok.length = 0; this._gyalogosok.length = 0;
    for (const n of npc) {
      if (!n.obj?.visible && n.tipus !== 'jaror') continue;
      const q = n.obj.position;
      if (n.tipus === 'auto' || n.tipus === 'jaror') {
        const e = this._cpv.get(n) || { x: q.x, z: q.z }, s = Math.hypot(q.x - e.x, q.z - e.z) / 0.5;
        this._cpv.set(n, { x: q.x, z: q.z });
        this._autok.push({ x: q.x, z: q.z, seb: s });
        if (n.tipus === 'jaror') this._jarorok.push({ x: q.x, z: q.z, n });
      } else if (n.tipus === 'gyalogos') this._gyalogosok.push(n);
    }
    // sziréna: az üldöző járőr hangja riasztja a madarakat és a vadat
    for (const x of J.sz?.jarorok?.values?.() || []) if (x.sz && x.n?.obj) { const q = x.n.obj.position; this.zaj(q.x, q.z, 0.55, 'sziren'); }
  }

  // ------------------------------------------------------------------ viselkedés
  _viselkedes(a, dt, c) {
    const M = a.M, P = a.P, o = a.obj.position;
    a.t -= dt; a.ugatT -= dt; a.ugatHang -= dt; a.sebzettT -= dt; a.kergetHutes -= dt;
    M.cel.sebzett = a.sebzettT > 0 ? 1 : 0;
    if (a.all === 'halott') { M.v = 0; return; }
    if (a.repul) return this._repulLep(a, dt);
    const dp = Math.hypot(o.x - c.p.x, o.z - c.p.z);
    // ---- veszély: a játékos (gyalog / autóval) és a mozgó autók
    if (a.all !== 'menekul' && !(a.P.tip === 'kutya')) {
      let fel = false, fx = 0, fz = 0;
      if (c.gyalog && P.felTav && dp < P.felTav * (c.pSeb > 3 ? 1.5 : 1) && !(a.P.tip === 'legelo' && c.pSeb < 2)) { fel = true; fx = c.p.x; fz = c.p.z; }
      if (!fel && c.vezet && P.felKocsi && dp < P.felKocsi * Math.min(1.3, 0.4 + c.pSeb / 8) && c.pSeb > 1.2) { fel = true; fx = c.p.x; fz = c.p.z; }
      if (!fel && P.felKocsi && a.d < 120) for (const k of this._autok) if (k.seb > 2 && Math.hypot(o.x - k.x, o.z - k.z) < P.felKocsi * 0.6) { fel = true; fx = k.x; fz = k.z; break; }
      if (fel) { if (a.P.tip === 'golya') this._felszall(a, fx, fz); else this._menekul(a, fx, fz, a.P.tip === 'vad' ? 6 + Math.random() * 4 : 3 + Math.random() * 2); if (a.repul) return; }
    }
    // a fej a játékos felé fordul, ha közel van (és nem menekül)
    const pszog = Math.atan2(c.p.x - o.x, c.p.z - o.z);
    M.fejNez = kozel(M.fejNez, dp < 9 && a.all !== 'menekul' ? Math.max(-1.1, Math.min(1.1, szog(pszog - a.yaw))) : 0, Math.min(1, dt * 3));
    switch (P.tip) {
      case 'kutya': this._kutya(a, dt, c, dp); break;
      case 'tyuk': this._tyuk(a, dt, c, dp); break;
      case 'macska': this._macska(a, dt, c, dp); break;
      case 'legelo': this._legelo(a, dt, c, dp); break;
      case 'vad': this._vad(a, dt, c, dp); break;
      case 'golya': this._golya(a, dt, c, dp); break;
    }
  }

  /** Pózok egyszerre: csak a felsoroltak 1-esek, a többi 0. */
  _poz(a, pozok = {}) { for (const k in a.M.cel) a.M.cel[k] = pozok[k] ?? 0; if (a.sebzettT > 0) a.M.cel.sebzett = 1; }

  /** Menekülés a (fx, fz) ponttól mp másodpercig. */
  _menekul(a, fx, fz, mp) {
    if (a.all === 'halott') return;
    if (a.all !== 'menekul') { this.stat.menekules++; if (a.P.tip === 'tyuk') { this.stat.tyukMenekul++; if (a.d < 30 && Math.random() < 0.6) this.J.hang?.play?.('tyuk', { pos: a.obj, vol: 1, pitch: 1.15 + Math.random() * 0.15 }); } }
    a.all = 'menekul'; a.fx = fx; a.fz = fz; a.t = mp; a.menekulT = 0;
    a.zig = (Math.random() - 0.5) * 2;
  }
  _ugat(a, x, z, mp = 2) {
    if (a.all === 'halott') return;
    if (a.all !== 'ugat') this.stat.ugatas++;
    if (a.all !== 'kovet' && a.all !== 'kerget') a.all = 'ugat';
    a.ux = x; a.uz = z; a.ugatT = Math.max(a.ugatT, mp);
    if (a.all === 'ugat') a.t = Math.max(a.t, mp);
  }

  /** Lépés a célpont felé (vagy egy irányba): fordul, gyorsul, nem megy épületbe és vízbe. */
  _lep(a, dt, yawCel, vCel, korlat = null) {
    const fordul = a.faj === 'tehen' ? 1.6 : a.faj === 'golya' ? 2.2 : 4.5;
    const dy = szog(yawCel - a.yaw);
    a.yaw += Math.max(-fordul * dt, Math.min(fordul * dt, dy));
    // nagy fordulásnál lassít
    const vc = vCel * (Math.abs(dy) > 1.2 ? 0.35 : 1);
    a.v = kozel(a.v, vc, Math.min(1, dt * (vc > a.v ? 3.5 : 6)));
    const o = a.obj.position;
    if (a.v > 0.01) {
      const nx = o.x + Math.sin(a.yaw) * a.v * dt, nz = o.z + Math.cos(a.yaw) * a.v * dt;
      const r = a.faj === 'tehen' ? 0.7 : 0.3;
      let ok = this._szabad(nx, nz, r);
      if (ok && korlat && Math.hypot(nx - korlat.x, nz - korlat.z) > korlat.r && Math.hypot(nx - korlat.x, nz - korlat.z) > Math.hypot(o.x - korlat.x, o.z - korlat.z)) ok = false;
      if (ok) { o.x = nx; o.z = nz; a.blokk = 0; }
      else {
        // kitérés: az akadály mentén csúszik (a megszokott oldalra próbál előbb), nem áll meg a falnál
        a.blokk = (a.blokk || 0) + dt;
        const s = a.zig > 0 ? 1 : -1, l = a.v * dt;
        let ment = false;
        for (const k of [0.7, -0.7, 1.4, -1.4, 2.1, -2.1]) {
          const y = a.yaw + k * s, ex = o.x + Math.sin(y) * l, ez = o.z + Math.cos(y) * l;
          if (this._szabad(ex, ez, r) && !(korlat && Math.hypot(ex - korlat.x, ez - korlat.z) > korlat.r && Math.hypot(ex - korlat.x, ez - korlat.z) > Math.hypot(o.x - korlat.x, o.z - korlat.z))) {
            o.x = ex; o.z = ez; a.yaw += k * s * Math.min(1, dt * 6); ment = true; break;
          }
        }
        if (!ment) { a.yaw += s * dt * 3; a.v *= 0.5; }
        if (a.blokk > 2.5) { a.zig = -s; a.blokk = 0; }   // tartósan beragadt: a másik oldalon kerül
      }
    }
    o.y = this.V.talaj(o.x, o.z);
    a.obj.rotation.y = a.yaw;
    a.M.v = a.v;
  }
  _megy(a, dt, cx, cz, v, korlat = null, er = 0.35) {
    const o = a.obj.position, d = Math.hypot(cx - o.x, cz - o.z);
    if (d < er) { this._lep(a, dt, a.yaw, 0, korlat); return true; }
    this._lep(a, dt, Math.atan2(cx - o.x, cz - o.z), d < 1 ? v * Math.max(0.3, d) : v, korlat);
    return false;
  }
  _all(a, dt) { this._lep(a, dt, a.yaw, 0); }
  _menekulLep(a, dt, extraYaw = 0) {
    const o = a.obj.position;
    a.menekulT += dt;
    let y = Math.atan2(o.x - a.fx, o.z - a.fz) + extraYaw;
    if (a.blokk > 0.4) { a.zig = -a.zig || 1; a.blokk = 0; }
    this._lep(a, dt, y, a.P.fut * (a.sebzettT > 0 ? 0.55 : 1));
    if (a.t <= 0) { a.all = 'figyel'; a.t = 2 + Math.random() * 3; }
  }

  // ---- kutya
  _kutya(a, dt, c, dp) {
    const o = a.obj.position, A = a.A || {}, h = a.otthon, ora = c.ora;
    const gazdaE = A.gazda === 'jatekos', K = A.kiser;
    const kiser = gazdaE && c.gyalog && K && Math.hypot(c.p.x - K[0], c.p.z - K[1]) < K[2];
    // járőr a közelben: ugat rá; ha a játékos közel van (vagy Bodri a tanyánál), figyelmeztet
    for (const j of this._jarorok) {
      const dj = Math.hypot(o.x - j.x, o.z - j.z);
      if (dj < 48) {
        this._ugat(a, j.x, j.z, 2.5);
        if (dp < 95 || gazdaE) this._figyelmeztet(a, j, dj);
      }
    }
    // idegen: a játékos más udvarán gyalog
    const idegen = !gazdaE && c.gyalog && Math.hypot(c.p.x - h.x, c.p.z - h.z) < h.r + 7 && dp < 16;
    if (idegen && a.all !== 'kovet') this._ugat(a, c.p.x, c.p.z, 1.5);
    // az elhaladó autót kergeti egy darabon
    if (!gazdaE && c.vezet && c.pSeb > 4 && dp < 16 && a.kergetHutes <= 0 && a.all !== 'kerget' && Math.hypot(o.x - h.x, o.z - h.z) < h.r + 10) {
      a.all = 'kerget'; a.t = 5 + Math.random() * 2; a.kergetHutes = 30; this.stat.kerget++;
    }
    // a gazda követése
    if (kiser && a.all !== 'kerget') {
      if (a.all !== 'kovet') { a.all = 'kovet'; if (!a.koszont && dp > 6) { a.koszont = true; a.ugatHang = 0; this._ugat(a, c.p.x, c.p.z, 0.8); a.all = 'kovet'; this.stat.kutyaJon++; } }
    } else if (gazdaE && a.all === 'kovet') { a.all = 'pihen'; a.t = 1; }
    if (gazdaE && !kiser && dp > 45) a.koszont = false;
    // NPC-gazda: a közeli falusi gyalogos nyomába szegődik
    if (A.gazda === 'npc' && a.all !== 'kerget' && a.all !== 'ugat') {
      a.kovetT -= dt;
      if (!a.gazdaNpc && a.kovetT <= 0) {
        a.kovetT = 4;
        let best = null, bd = 22;
        for (const n of this._gyalogosok) { const q = n.obj.position, d = Math.hypot(q.x - h.x, q.z - h.z); if (d < bd && n.obj.visible) { bd = d; best = n; } }
        if (best && Math.random() < 0.6) { a.gazdaNpc = best; a.all = 'kovet'; this.stat.kovet++; }
      }
      if (a.gazdaNpc) {
        const q = a.gazdaNpc.obj.position;
        if (!a.gazdaNpc.obj.visible || Math.hypot(q.x - h.x, q.z - h.z) > 110 || this.ora > 21.5) { a.gazdaNpc = null; a.all = 'pihen'; a.t = 0; a.kovetT = 40; }
      }
    }
    const M = a.M;
    M.csovalas = kozel(M.csovalas, (a.all === 'kovet' && (gazdaE ? dp < 5 : true)) || (gazdaE && dp < 4) ? 1 : 0, Math.min(1, dt * 2));
    switch (a.all) {
      case 'kovet': {
        let tx, tz, mozog;
        if (gazdaE) {
          // a játékos mögött-mellett, 1,8 m-re; ha megállsz, melléd fekszik
          const e = this.J.camera.matrixWorld.elements, fy = Math.atan2(-e[8], -e[10]);   // a nézés iránya (xz)
          tx = c.p.x - Math.sin(fy) * 1.2 + Math.cos(fy) * 1.2; tz = c.p.z - Math.cos(fy) * 1.2 - Math.sin(fy) * 1.2;
          mozog = this._pAll < 4;
        } else {
          const q = a.gazdaNpc.obj.position, ry = a.gazdaNpc.obj.rotation.y;
          tx = q.x - Math.sin(ry) * 1.6 + Math.cos(ry) * 0.8; tz = q.z - Math.cos(ry) * 1.6 - Math.sin(ry) * 0.8; mozog = true;
        }
        const d = Math.hypot(tx - o.x, tz - o.z);
        const v = d > 8 ? a.P.fut : d > 3 ? 2.2 : d > 0.6 ? 1.0 : 0;
        if (!mozog && d < 2.5) {   // melléd fekszik, feléd fordulva
          this._lep(a, dt, Math.atan2(c.p.x - o.x, c.p.z - o.z), 0);
          this._poz(a, { fek: 1 });
        } else { this._megy(a, dt, tx, tz, v, null, 0.6); this._poz(a, {}); }
        if (a.ugatT > 0) a.M.cel.ugat = 1;
        break;
      }
      case 'kerget': {
        // a kocsi mellett fut, ugat; a háztól 35 m-nél tovább nem megy
        const tx = c.p.x, tz = c.p.z, haz = Math.hypot(o.x - h.x, o.z - h.z);
        if (haz > h.r + 35 || a.t <= 0) { a.all = 'pihen'; a.t = 2; break; }
        this._megy(a, dt, tx, tz, a.P.fut, null, 4);
        this._poz(a, { ugat: 1 });
        if (a.ugatHang <= 0) { a.ugatHang = 0.7 + Math.random() * 0.6; this.J.hang?.play?.('kutya', { pos: a.obj, vol: 0.6 }); }
        break;
      }
      case 'ugat': {
        // a hang felé fordul, kicsit odébb megy (a kerítésig), ugat
        const kerites = { x: h.x, z: h.z, r: h.r + 1.5 }, d = Math.hypot(a.ux - o.x, a.uz - o.z);
        if (d > 4 && !gazdaE) this._megy(a, dt, a.ux, a.uz, 2.4, kerites, 3.5);
        else this._lep(a, dt, Math.atan2(a.ux - o.x, a.uz - o.z), 0);
        this._poz(a, { ugat: a.ugatT > 0 ? 1 : 0, figyel: 1 });
        if (a.ugatT > 0 && a.ugatHang <= 0 && a.d < 120) { a.ugatHang = 0.9 + Math.random() * 1.4; this.J.hang?.play?.('kutya', { pos: a.obj, vol: a.d < 30 ? 0.6 : 0.4 }); }
        if (a.ugatT <= 0 && a.t <= 0) { a.all = 'pihen'; a.t = 1 + Math.random() * 2; }
        break;
      }
      default: this._udvar(a, dt, c, { fekvo: A.fekvo ?? 0.4, alszik: ora < 5.5 || ora > 22, delutan: ora > 13 && ora < 15.5 ? 0.35 : 0, v: a.P.jar });
    }
  }
  _figyelmeztet(a, j, dj) {
    if (this.t - this._figyT < 40) return;
    this._figyT = this.t; this.stat.figyelmeztetes++;
    const nev = a.nev ? a.nev[0].toUpperCase() + a.nev.slice(1) : 'Egy kutya';
    const tav = Math.round(Math.hypot(j.x - this.J.jatekosPoz().x, j.z - this.J.jatekosPoz().z) / 10) * 10;
    this.J.felirat?.(`${nev.toUpperCase()} UGAT`, `Járőr közeledik, kb. ${tav} m-re. Ha van nálad valami, most dugd el.`, 3.5);
    dispatchEvent(new CustomEvent('fauna:figyelmeztet', { detail: { kutya: a.id, nev: a.nev, x: j.x, z: j.z, tav } }));
    this.J.T?.esemeny?.({ type: 'kutyaFigyelmeztet', kutya: a.nev || a.id });
  }

  /** Udvari rutin (kutya, macska, tyúk, kecske, tehén): pihen / sétál a kerítésen belül / fekszik / alszik; pózok fajonként. */
  _udvar(a, dt, c, o) {
    const h = a.otthon, M = a.M;
    if (a.all === 'menekul') return this._menekulLep(a, dt, a.P.tip === 'tyuk' ? Math.sin(a.menekulT * 7) * 0.5 : 0) || this._poz(a, { riadt: a.P.tip === 'tyuk' ? 1 : 0 });
    if (a.all === 'figyel') { this._all(a, dt); this._poz(a, { figyel: 1 }); if (a.t <= 0) { a.all = 'pihen'; a.t = 0; } return; }
    if (o.alszik) {
      // éjjel: haza, és lefekszik
      if (a.all !== 'alszik') { a.all = 'haza'; }
      if (a.all === 'haza') { if (this._megy(a, dt, h.x + (a.ox ?? 0), h.z + (a.oz ?? 0), o.v, null, 0.5) || a.t < -20) { a.all = 'alszik'; } this._poz(a, {}); return; }
      this._all(a, dt); this._poz(a, a.faj === 'tyuk' || a.faj === 'kakas' ? { fek: 1 } : { alszik: 1, fek: 1 }); return;
    }
    if (a.all === 'alszik' || a.all === 'haza') { a.all = 'pihen'; a.t = 0; }
    if (a.t <= 0) {
      const r = Math.random(), fek = o.fekvo + (o.delutan || 0);
      a.ox = (Math.random() - 0.5) * Math.min(2, h.r); a.oz = (Math.random() - 0.5) * Math.min(2, h.r);
      if (r < fek) { a.all = 'fekszik'; a.t = 10 + Math.random() * 25; }
      else if (r < fek + 0.35) { a.all = 'setal'; const hh = this._hely(h.x, h.z, h.r, 0.3) || [h.x, h.z]; a.cel = hh; a.t = 12; }
      else { a.all = 'pihen'; a.t = 3 + Math.random() * 6; }
    }
    if (a.all === 'setal') {
      if (this._megy(a, dt, a.cel[0], a.cel[1], o.v, { x: h.x, z: h.z, r: h.r + 1.5 })) { a.all = 'pihen'; a.t = 2 + Math.random() * 4; }
      this._poz(a, o.setalPoz || {}); return;
    }
    this._all(a, dt);
    if (a.all === 'fekszik') this._poz(a, o.fekPoz || { fek: 1 });
    else this._poz(a, o.pihenPoz || {});
  }

  // ---- tyúk, kakas
  _tyuk(a, dt, c, dp) {
    const ej = c.ora < 5.6 || c.ora > 19.6 || this.eso > 0.5;
    // a kakas hajnalban kukorékol
    if (a.faj === 'kakas' && c.ora > 4.8 && c.ora < 7.5 && this.eso <= 0.5 && (a.kukT = (a.kukT ?? Math.random() * 20) - dt) <= 0) {
      a.kukT = 30 + Math.random() * 40; a.kukorek = 1.6; this.stat.kukorekol++;
      if (a.d < 160) this.J.hang?.play?.('kakas', { pos: a.obj, vol: 0.8 });
    }
    a.kukorek = (a.kukorek ?? 0) - dt;
    this._udvar(a, dt, c, { fekvo: 0.08, alszik: ej, v: a.P.jar,
      pihenPoz: { csipeg: Math.random() < 0.02 ? 0 : 1, kapar: Math.sin(this.t * 0.3 + a.R.mesh.id) > 0.75 ? 1 : 0 }, setalPoz: { csipeg: 0.3 }, fekPoz: { fek: 1 } });
    if (a.kukorek > 0) a.M.cel.ugat = 1;
  }
  // ---- macska: nappal napozik, este cserkél
  _macska(a, dt, c, dp) {
    const este = c.ora > 18.5 || c.ora < 6;
    this._udvar(a, dt, c, { fekvo: este ? 0.15 : (a.A?.fekvo ?? 0.6), alszik: false, v: este ? 0.8 : a.P.jar, fekPoz: { fek: 1, alszik: c.ora > 12 && c.ora < 16 ? 1 : 0 }, pihenPoz: { ul: 1 } });
    if (este) a.otthon.r = (a.A?.sugar ?? 5) * 2.2; else a.otthon.r = a.A?.sugar ?? 5;
  }
  // ---- tehén, kecske: legel, délben és éjjel fekszik; a kecske kíváncsi
  _legelo(a, dt, c, dp) {
    const ora = c.ora, fekszik = ora < 5.5 || ora > 21 || (ora > 12 && ora < 14.5 && a.faj === 'tehen');
    if (a.faj === 'kecske' && c.gyalog && dp < 7 && this._pAll > 1.5 && a.all !== 'menekul' && a.all !== 'kivancsi' && (a.kivT -= dt) <= 0) { a.all = 'kivancsi'; a.t = 8; a.kivT = 25; }
    if (a.all === 'kivancsi') {
      const o = a.obj.position, d = Math.hypot(c.p.x - o.x, c.p.z - o.z);
      if (d > 1.4) this._megy(a, dt, c.p.x, c.p.z, 0.7, null, 1.3); else this._lep(a, dt, Math.atan2(c.p.x - o.x, c.p.z - o.z), 0);
      this._poz(a, { figyel: 1 });
      if (a.t <= 0 || d > 12) { a.all = 'pihen'; a.t = 2; }
      return;
    }
    this._udvar(a, dt, c, { fekvo: fekszik ? 1 : 0.05, alszik: false, v: a.P.jar * 0.5, pihenPoz: { legel: 1 }, setalPoz: { legel: 0.6 }, fekPoz: { fek: 1, legel: fekszik ? 0 : 0.3 } });
  }
  // ---- őz és nyúl
  _vad(a, dt, c, dp) {
    const o = a.obj.position, M = a.M, ora = c.ora;
    if (a.all === 'menekul') {
      const zig = a.faj === 'nyul' ? Math.sin(a.menekulT * 3.2 + a.zig * 3) * 0.75 : 0;
      // az őz az erdő felé fut, ha az nem a veszély felé van
      let ex = zig;
      if (a.rejtek) { const yr = Math.atan2(a.rejtek.x - o.x, a.rejtek.z - o.z), ya = Math.atan2(o.x - a.fx, o.z - a.fz); if (Math.cos(yr - ya) > -0.1) ex += szog(yr - ya) * 0.6; }
      this._menekulLep(a, dt, ex);
      this._poz(a, { riadt: 1 });
      return;
    }
    if (a.all === 'figyel') { this._all(a, dt); this._poz(a, { figyel: 1, riadt: 0.5 }); if (a.t <= 0) { a.all = 'pihen'; a.t = 0; } return; }
    if (a.faj === 'oz') {
      // hajnalban, alkonyatkor és éjjel a mezőn legel, napközben az erdőszélen fekszik
      const kint = ora < 8.5 || ora > 17;
      const C = kint ? a.legelo : a.rejtek;
      const d = Math.hypot(C.x - o.x, C.z - o.z);
      if (d > 12) { this._megy(a, dt, C.x + (a.ox ?? 0), C.z + (a.oz ?? 0), d > 30 ? 2.2 : a.P.jar * 1.4); this._poz(a, {}); a.all = 'vonul'; return; }
      if (a.all === 'vonul') { a.all = 'pihen'; a.t = 0; a.ox = (Math.random() - 0.5) * 6; a.oz = (Math.random() - 0.5) * 6; }
      a.otthon.x = C.x; a.otthon.z = C.z; a.otthon.r = kint ? 14 : 5;
      return this._udvar(a, dt, c, { fekvo: kint ? 0.05 : 0.85, alszik: false, v: a.P.jar * 0.5, pihenPoz: { legel: kint ? 1 : 0, figyel: kint ? 0 : 0.5 }, setalPoz: { legel: 0.4 }, fekPoz: { fek: 1 } });
    }
    // nyúl: ül (guggol), szökdécsel, legel
    this._udvar(a, dt, c, { fekvo: 0.25, alszik: false, v: 0.6, pihenPoz: { legel: Math.random() < 0.01 ? 0 : 0.7 }, fekPoz: { fek: 1 } });
  }
  // ---- gólya: lépked, csipeget, néha kelepel; ha megriad, felszáll és arrébb leszáll
  _golya(a, dt, c, dp) {
    if (a.all === 'figyel') { this._all(a, dt); this._poz(a, { figyel: 1 }); if (a.t <= 0) { a.all = 'pihen'; a.t = 0; } return; }
    if ((a.kelT = (a.kelT ?? 10 + Math.random() * 30) - dt) <= 0) { a.kelT = 25 + Math.random() * 40; a.kelepel = 1.5; }
    a.kelepel = (a.kelepel ?? 0) - dt;
    const ej = c.ora < 5.2 || c.ora > 20.5;
    this._udvar(a, dt, c, { fekvo: 0, alszik: false, v: ej ? 0 : a.P.jar, pihenPoz: { csipeg: ej ? 0 : 1 }, setalPoz: { csipeg: 0.2 } });
    if (a.kelepel > 0) a.M.cel.ugat = 1;
  }
  /** A gólya felszáll a (fx, fz) ponttól el, ívben 70–120 m-re repül, és leszáll. */
  _felszall(a, fx, fz) {
    if (a.repul || a.all === 'halott') return;
    const o = a.obj.position, y0 = Math.atan2(o.x - fx, o.z - fz);
    let L = null;
    for (let k = 0; k < 10 && !L; k++) {
      const y = y0 + (Math.random() - 0.5) * 1.2, d = 70 + Math.random() * 50, x = o.x + Math.sin(y) * d, z = o.z + Math.cos(y) * d;
      if (this._szabad(x, z, 1) && MEZO.has(felulet(x, z))) L = [x, z];
    }
    if (!L) L = [o.x + Math.sin(y0) * 90, o.z + Math.cos(y0) * 90];
    const S = o.clone(), E = new THREE.Vector3(L[0], this.V.talaj(L[0], L[1]), L[1]);
    const C = S.clone().lerp(E, 0.5); C.y = Math.max(S.y, E.y) + 16 + Math.random() * 8;
    a.repul = { S, C, E, u: 0, dur: S.distanceTo(E) / a.P.repul };
    a.all = 'repul'; this.stat.felrebben++;
    a.otthon.x = L[0]; a.otthon.z = L[1];
  }
  _repulLep(a, dt) {
    const R = a.repul, M = a.M;
    R.u = Math.min(1, R.u + dt / R.dur);
    // vízszintesen enyhén gyorsul és lassul; függőlegesen gyorsan emelkedik (néhány szárnycsapás), siklva ereszkedik
    const u = R.u, e = u * u * (3 - 2 * u) * 0.5 + u * 0.5, H = R.C.y - Math.max(R.S.y, R.E.y);
    const o = a.obj.position, px = o.x, pz = o.z;
    o.set(R.S.x + (R.E.x - R.S.x) * e, R.S.y + (R.E.y - R.S.y) * u + H * Math.pow(Math.sin(Math.PI * u), 0.55), R.S.z + (R.E.z - R.S.z) * e);
    if (Math.hypot(o.x - px, o.z - pz) > 1e-4) a.yaw = Math.atan2(o.x - px, o.z - pz);
    a.obj.rotation.y = a.yaw;
    // a felszállás és a leszállás néhány lépés a földön
    const lev = u > 0.04 && u < 0.96 ? 1 : 0;
    this._poz(a, { repul: lev });
    M.v = lev ? 0 : 1.2;
    if (u >= 1) { a.repul = null; a.all = 'figyel'; a.t = 4; o.y = this.V.talaj(o.x, o.z); M.v = 0; }
  }

  // ================================================================== próba / mérés
  allapot() {
    const fajok = {}; for (const a of this.lista) fajok[a.faj] = (fajok[a.faj] || 0) + 1;
    return { db: this.lista.length, cellak: this.cellak.size, fajok, stat: { ...this.stat }, halUgras: this.hal.db,
      lathato: this.lista.filter(a => a.obj.visible).length,
      lista: this.lista.map(a => ({ id: a.id, faj: a.faj, all: a.all, x: +a.obj.position.x.toFixed(1), y: +a.obj.position.y.toFixed(2), z: +a.obj.position.z.toFixed(1), hp: +a.hp.toFixed(2), v: +a.v.toFixed(2), d: +a.d.toFixed(0), lathato: a.obj.visible })) };
  }
  dispose() { for (const a of [...this.lista]) this._torol(a); this.cellak.clear(); this.hal.dispose(); }
}
