// Kisüsti — streaming-buborék (2026-11-29, tulajdonos: „a gta sa trükje hogy a játékos körül egy buborékba renderel …
// ami nincs benne már azt nem a többit meg belehúzza”).
//
// A világ a kötegelő (vilag/kotegelo.js) celláira bomlik. Betöltéskor a streamelt rétegek cellái csak receptet kapnak
// (az összevonandó elemek listáját, a példányok mátrixát); a háló akkor épül, amikor a cella a buborékba ér, és eldobódik
// (geometria + GPU-puffer), amikor kilép. A recept marad, így a cella bármikor ugyanúgy visszajön.
//   - Akadás nélkül: az építés generátor (betolto.js mergeItemsLepes), képkockánként időkeretben (KERET ms) fut;
//     ha a játékos 60 m-en belül hiányzó cellát lát, a keret nő (SURGOS ms), hogy ne legyen lyuk.
//   - Előre tölt: a játékos sebességéből (jármű) a menetirányban ELORE mp-nyi úttal arrébb is van fókusz.
//   - Több fókusz: a játékos mellett a coop-társ, a küldetés célpontja és a sztori-helyszín is tart egy kisebb buborékot
//     (fokuszok callback), így a távoli célpont épülete és ütközője is kész, mire odaér valaki.
//   - Horizont: az épület-réteg cellájának a nagy elemeiből (fal, tető, torony; TAVOLI m-nél nagyobb sugár) betöltéskor
//     egyszer összevont, árnyékot nem vető távoli proxyja van. A buborékon kívül ez látszik, a buborékban a teljes köteg,
//     így a térkép széléig nincs lyuk, és nincs „felbukkanás”: a váltás csak a kis részleteket érinti, 280 m-en túl.
//   - Ütközők (Utkozok.alszik/ebred), terep (a 2 m-es darab csak közel, terep.js), NPC-figurák (npc.js) ugyanettől a
//     buboréktól függnek; az állapotuk (hely, rutin, útvonal) megmarad.
// ?stream=0: a régi, egyben épülő világ (A/B mérés).
import * as THREE from 'three';
import { mergeItemsLepes } from './betolto.js';

const q = typeof location !== 'undefined' ? new URLSearchParams(location.search) : null;
export const STREAM = q?.get('stream') !== '0';

/** Rétegenként: [be, ki] — a cella legközelebbi pontjának távolsága a fókusztól (m), amelyen belül épül / amelyen túl lebomlik. */
export const BUB = { epulet: [170, 230], kozep: [150, 200], bokor: [260, 320], kis: [60, 90] };
/** A távoli proxyba kerülő elem legkisebb befoglaló sugara (m) rétegenként; ahol nincs, ott nincs proxy (a réteg távja úgyis rövid). */
export const TAVOLI = { epulet: 0, kozep: 3.0 };
/** A távoli proxy csúcs-összevonásának rácsa (m): 170 m-en túl egy 0,6 m-es részlet ~2 képpont. */
export const TAVOLI_Q = 0.6;

/**
 * Csúcs-összevonás (vertex clustering): a q m-es rács egy cellájába eső, közel azonos normálú csúcsok egy csúccsá
 * válnak, a semmivé zsugorodó háromszögek kiesnek. Az anyag, az uv és a szín marad (ugyanaz a shader, mint közelről:
 * a váltás nem látszik színugrásként). A normál-irány külön kulcs, így a fal és a tető éle éles marad.
 */
export function klaszterez(geo, q) {
  const P = geo.attributes.position.array, N = geo.attributes.normal?.array, U = geo.attributes.uv?.array, C = geo.attributes.color?.array, I = geo.index.array;
  const n = P.length / 3, map = new Map(), remap = new Uint32Array(n), rep = [];
  for (let i = 0; i < n; i++) {
    const ix = Math.round(P[i * 3] / q) + 8192, iy = Math.round(P[i * 3 + 1] / q) + 1024, iz = Math.round(P[i * 3 + 2] / q) + 8192;
    const nk = N ? (Math.round(N[i * 3]) + 1) * 9 + (Math.round(N[i * 3 + 1]) + 1) * 3 + (Math.round(N[i * 3 + 2]) + 1) : 0;
    const k = ((ix * 16384 + iz) * 2048 + iy) * 27 + nk;
    let r = map.get(k); if (r === undefined) { r = rep.length; map.set(k, r); rep.push(i); }
    remap[i] = r;
  }
  const idx = [];
  for (let t = 0; t < I.length; t += 3) { const a = remap[I[t]], b = remap[I[t + 1]], c = remap[I[t + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  const m = rep.length, g = new THREE.BufferGeometry();
  const kiv = (A, k) => { const o = new Float32Array(m * k); for (let j = 0; j < m; j++) for (let e = 0; e < k; e++) o[j * k + e] = A[rep[j] * k + e]; return o; };
  g.setAttribute('position', new THREE.BufferAttribute(kiv(P, 3), 3));
  if (N) g.setAttribute('normal', new THREE.BufferAttribute(kiv(N, 3), 3));
  if (U) g.setAttribute('uv', new THREE.BufferAttribute(kiv(U, 2), 2));
  if (C) g.setAttribute('color', new THREE.BufferAttribute(kiv(C, 3), 3));
  g.setIndex(new THREE.BufferAttribute(m > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}
export const ST = {
  KERET: 2.5,        // ms/képkocka a háttérépítésre
  SURGOS: 9,         // ms/képkocka, ha a közelben (SURGOS_TAV) hiányzik cella
  SURGOS_TAV: 60,
  ELORE: 3.0,        // mp: ennyi útnyival a menetirány előtt is fókusz (8 m/s fölött)
  UTK: [180, 240],   // ütközők be/ki (m, a 128 m-es ütköző-cella középpontjától)
  UTK_CELLA: 128,
  FOKUSZ_R: 0.45,    // a mellék-fókusz (coop-társ, célpont) buborékja a játékosénak ennyiszerese
  DONT: 0.2,         // mp: a be/ki döntés gyakorisága
  UGRAS_R: 80,       // m: teleport után ezen belül azonnal (egy képkockában) épül minden
};

export class Streamer {
  constructor(ctx, terep = null) {
    this.ctx = ctx; this.terep = terep;
    this.cellak = ctx.lod.list.filter(c => c.recept?.length);
    for (const c of this.cellak) { c.st = 0; c.halok = []; c.gen = null; c.prio = 0; }
    this.sor = []; this.fokuszok = null; this.hook = { uj: null, torol: null };
    this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this._van = false; this.t = 0;
    this.s = { betoltve: 0, lebontva: 0, epitMs: 0, maxKepMs: 0, csucsok: [], reszek: { dont: 0, terep: 0, cella: 0 } };
    this.be = true;
    this.alvok = new Alvok();   // általános alvó-figurák (pl. fauna): V.stream.alvok.felvesz(obj) / .ki(obj)
    this._extra = [];
  }
  /** A buborékba eső cellák azonnali felépítése (betöltéskor, teleport után; a fade/betöltőkép takarja). */
  most(cam, sugar = Infinity) {
    this._extraFrissit();
    this._fokusz(cam, 0);
    this._dont(true);
    const marad = [];
    for (const c of this.sor) { if (c.prio <= sugar) { this._epitMind(c); } else marad.push(c); }
    this.sor = marad;
    this.terep?.stream?.(cam, Infinity);
    this._utk(true);
  }
  _fokusz(cam, dt) {
    if (this._van && dt > 0) {
      const vx = (cam.x - this.pos.x) / dt, vz = (cam.z - this.pos.z) / dt;
      if (Math.hypot(vx, vz) < 120) { const a = 1 - Math.exp(-dt * 3); this.vel.x += (vx - this.vel.x) * a; this.vel.z += (vz - this.vel.z) * a; }
      else { this.vel.set(0, 0, 0); this._ugras = true; }   // teleport (pl. jelenet, beszállás): a belső kör azonnal épül
    }
    this.pos.set(cam.x, 0, cam.z); this._van = true;
    const F = [{ x: cam.x, z: cam.z, k: 1 }];
    const v = Math.hypot(this.vel.x, this.vel.z);
    if (v > 8) F.push({ x: cam.x + this.vel.x * ST.ELORE, z: cam.z + this.vel.z * ST.ELORE, k: 0.85 });
    for (const p of this._extra) F.push(p);
    this.F = F;
  }
  /** A mellék-fókuszok (coop-társ, küldetés célja) — a döntés ütemében, nem képkockánként. */
  _extraFrissit() {
    let L = []; try { L = this.fokuszok?.() || []; } catch (e) { L = []; }
    this._extra = L.filter(p => p && Number.isFinite(p.x) && Number.isFinite(p.z)).map(p => ({ x: p.x, z: p.z, k: p.k ?? ST.FOKUSZ_R }));
  }
  /** A cella és a fókuszok legkisebb (szorzóval osztott) távolsága. */
  _tav(c) {
    let m = Infinity;
    for (const f of this.F) { const d = (Math.hypot(f.x - c.x, f.z - c.z) - c.r) / f.k; if (d < m) m = d; }
    return m;
  }
  _dont() {
    for (const c of this.cellak) {
      const [be, ki] = BUB[c.layer], d = this._tav(c);
      c.prio = d;
      if (d < be && c.st === 0) { c.st = 1; this.sor.push(c); }
      else if (d > ki && c.st === 1) { c.st = 0; c.gen = null; this._eldob(c); }
      else if (d > ki && c.st === 2) this._lebont(c);
    }
    this.sor = this.sor.filter(c => c.st === 1).sort((a, b) => a.prio - b.prio);
  }
  _utk(azonnal = false) {
    const U = this.ctx.utk; if (!U.alszik) return;
    const S = ST.UTK_CELLA;
    for (const [k, L] of U.sk) {
      const cx = (L.i + 0.5) * S, cz = (L.j + 0.5) * S;
      let d = Infinity; for (const f of this.F) d = Math.min(d, (Math.hypot(f.x - cx, f.z - cz) - S * 0.7072) / f.k);
      if (L.alszik && d < ST.UTK[0]) U.ebred(k);
      else if (!L.alszik && d > ST.UTK[1]) U.alszik(k);
    }
  }
  /** Képkockánként (V.update). */
  update(dt, cam) {
    if (!this.be) return;
    const t0 = performance.now();
    this._fokusz(cam, dt);
    if (this._ugras) { this._ugras = false; this.most(cam, ST.UGRAS_R); return; }
    this.t += dt;
    if (this.t >= ST.DONT) { this.t = 0; this._extraFrissit(); this._dont(); this._utk(); this.alvok.update(cam); }
    const t1 = performance.now();
    this.terep?.stream?.(cam, t0 + ST.KERET);
    const t2 = performance.now(), R = this.s.reszek;
    if (this.sor.length) {
      const surgos = this.sor[0].prio < ST.SURGOS_TAV;
      const keret = surgos ? ST.SURGOS : ST.KERET;
      while (this.sor.length && performance.now() - t0 < keret) {
        const c = this.sor[0];
        if (!c.gen) c.gen = this._gen(c);
        const r = c.gen.next();
        if (r.done) { this.sor.shift(); this._kesz(c); }
      }
    }
    const t3 = performance.now(), ms = t3 - t0; this.s.epitMs += ms; if (ms > this.s.maxKepMs) this.s.maxKepMs = ms;
    // részenkénti csúcs (2026-11-29, B2): döntés/ütköző, terep, cellák — a 6. kapu pirosánál ebből látszik, mi viszi
    R.dont = Math.max(R.dont, t1 - t0); R.terep = Math.max(R.terep, t2 - t1); R.cella = Math.max(R.cella, t3 - t2);
  }
  _epitMind(c) { if (!c.gen) c.gen = this._gen(c); let r; do r = c.gen.next(); while (!r.done); this._kesz(c); }
  /** A cella hálóinak építése lépésenként (a kész hálók c.uj-ba gyűlnek, a jelenetbe csak a végén kerülnek). */
  *_gen(c) {
    c.uj = [];
    for (const R of c.recept) {
      if (R.tipus === 'kot') {
        const geo = yield* mergeItemsLepes(R.items, R.vc);
        const me = new THREE.Mesh(geo, R.mat);
        me.castShadow = R.cast; me.receiveShadow = true; me.matrixAutoUpdate = false;
        c.uj.push(me); yield;
      } else {
        const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
        const hasCol = R.list.some(r => r[5] != null);
        for (const pt of R.parts) {
          const im = new THREE.InstancedMesh(pt.geo, pt.mat, R.list.length);
          im.castShadow = R.shadow; im.receiveShadow = true;
          R.list.forEach((r, i) => {
            const [x, y, z, s, ry, cc, rx, rz] = r;
            e.set(rx, ry, rz, 'YXZ'); qq.setFromEuler(e); p.set(x, y, z);
            if (Array.isArray(s)) sc.set(s[0], s[1], s[2]); else sc.setScalar(s);
            m4.compose(p, qq, sc); im.setMatrixAt(i, m4);
            if (hasCol) im.setColorAt(i, col.set(cc ?? 0xffffff));
          });
          im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
          c.uj.push(im); yield;
        }
      }
    }
  }
  _kesz(c) {
    c.gen = null; c.st = 2; c.halok = c.uj; c.uj = null;
    for (const m of c.halok) c.g.add(m);
    if (c.tg) c.tg.visible = false;
    this.hook.uj?.(c.halok, c.layer);
    this.s.betoltve++;
  }
  _eldob(c) {
    for (const m of c.uj || []) { if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); }
    c.uj = null;
  }
  _lebont(c) {
    this.hook.torol?.(c.halok);
    for (const m of c.halok) { m.removeFromParent(); if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); }
    c.halok = []; c.st = 0;
    if (c.tg) c.tg.visible = true;
    this.s.lebontva++;
  }
  /**
   * Előmelegítés: a streamelt receptek minden anyag × hálófajta párjából egy egyháromszöges háló, hogy a betöltéskori
   * renderer.compile ezek shaderét is lefordítsa (különben a cella első megjelenése a fordítás idejére megakaszt).
   * A visszaadott csoportot a jatek.js a compile előtt a jelenetbe teszi, az első kép után kiveszi.
   */
  elomelegit() {
    const g = new THREE.Group(); g.name = 'stream:elomeleg';
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -500, 0, 0.01, -500, 0, 0, -500, 0.01], 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
    const volt = new Set();
    for (const c of this.cellak) for (const R of c.recept) {
      if (R.tipus === 'kot') {
        const k = R.mat.uuid + ':m'; if (volt.has(k)) continue; volt.add(k);
        const me = new THREE.Mesh(geo, R.mat); me.castShadow = R.cast; me.receiveShadow = true; me.frustumCulled = false; g.add(me);
      } else {
        const hasCol = R.list.some(r => r[5] != null);
        for (const pt of R.parts) {
          const k = pt.mat.uuid + ':i' + (hasCol ? 'c' : ''); if (volt.has(k)) continue; volt.add(k);
          const im = new THREE.InstancedMesh(geo, pt.mat, 1); im.setMatrixAt(0, new THREE.Matrix4());
          if (hasCol) im.setColorAt(0, new THREE.Color(1, 1, 1));
          im.castShadow = R.shadow; im.receiveShadow = true; im.frustumCulled = false; g.add(im);
        }
      }
    }
    g.userData.db = volt.size;
    return g;
  }
  /** Állapot (próbák, mérés). */
  stat() {
    let be = 0, ki = 0; for (const c of this.cellak) c.st === 2 ? be++ : ki++;
    const U = this.ctx.utk; let ua = 0; if (U.sk) for (const L of U.sk.values()) if (L.alszik) ua++;
    return { cellak: this.cellak.length, be, ki, sor: this.sor.length, betoltve: this.s.betoltve, lebontva: this.s.lebontva,
      epitMs: Math.round(this.s.epitMs), maxKepMs: +this.s.maxKepMs.toFixed(1), reszek: Object.fromEntries(Object.entries(this.s.reszek).map(([k, v]) => [k, +v.toFixed(1)])), utkCellak: U.sk ? U.sk.size : 0, utkAlvo: ua,
      terepHi: this.terep?.hiSzam?.() ?? null, sebesseg: +Math.hypot(this.vel.x, this.vel.z).toFixed(1) };
  }
  /** Egy pont körüli cellák állapota (a streaming-próba: nincs lyuk). */
  korul(x, z, r) {
    const out = { kell: 0, kesz: 0, hianyzik: [] };
    for (const c of this.cellak) {
      const d = Math.hypot(x - c.x, z - c.z) - c.r;
      // a cella a saját látótávján (Lod) túl úgysem látszik
      if (d < Math.min(r, BUB[c.layer][0], c.dist)) { out.kell++; if (c.st === 2) out.kesz++; else out.hianyzik.push(c.g.name); }
    }
    return out;
  }
}

// ------------------------------------------------------------ alvó figurák (NPC, állat)
// A buborékon kívüli figura kikerül a jelenetből, és a geometriájának GPU-puffere felszabadul (a three.js a következő
// rajzoláskor magától újra feltölti). A közös geometriát hivatkozásszámláló védi: csak az utolsó ébren lévő gazdája
// után szabadul fel. Az állapot (hely, útvonal, rutin) a hívónál marad, a figura objektuma ugyanaz.
const _ref = new Map();
export function gpuEbred(o) { o.traverse(m => { const g = m.geometry; if (g) _ref.set(g, (_ref.get(g) || 0) + 1); }); }
export function gpuAlszik(o) {
  o.traverse(m => { const g = m.geometry; if (!g) return; const n = (_ref.get(g) || 1) - 1; _ref.set(g, n); if (n <= 0) { g.dispose(); _ref.delete(g); } });
}
/** Általános alvó-kezelő (pl. a fauna): lista(obj, {be, ki}) — a jelenetből ki/be a kamera távolsága szerint; ki(obj) leiratkoztat. */
export class Alvok {
  constructor() { this.m = new Map(); this.n = 0; }
  felvesz(obj, o = {}) { if (!this.m.has(obj)) { this.m.set(obj, { be: o.be ?? 190, ki: o.ki ?? 230, szulo: null }); gpuEbred(obj); } }
  ki(obj) { const a = this.m.get(obj); if (!a) return; if (a.szulo) { a.szulo = null; } else gpuAlszik(obj); this.m.delete(obj); }
  update(cam) {
    this.n = 0;
    for (const [o, a] of this.m) {
      const d = Math.hypot(o.position.x - cam.x, o.position.z - cam.z);
      if (!a.szulo && d > a.ki && o.parent) { a.szulo = o.parent; o.removeFromParent(); gpuAlszik(o); }
      else if (a.szulo && d < a.be) { a.szulo.add(o); a.szulo = null; gpuEbred(o); }
      if (a.szulo) this.n++;
    }
  }
}
