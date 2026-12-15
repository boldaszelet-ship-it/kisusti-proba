// Kisüsti — bejárható belső terek (2026-11-18): a kocsma, a falusi vegyesbolt, a Hivatal és nagyapa konyhája.
//
//   import { Belter } from './vilag/belter/index.js';
//   J.belter = new Belter(J);       // betöltéskor, a renderer.compile ELŐTT (a lámpakészlet így nem fordít újra shadert)
//   J.belter.update(dt);            // képkockánként
//
// Hogyan működik:
//  · A héjat a házépítő hagyja nyitva (regiszter.js: nyitott ajtó, belülről átlátszó ablak, falütközők) — ugyanaz a
//    jelenet, nincs betöltés és nincs teleport: besétálsz.
//  · A berendezés szobánként EGY csoport, anyagonként egy hálóval (Epito). Takarás: a csoport csak akkor rajzolódik, ha
//    bent vagy, vagy ha egy ajtaja látszik (a smooth-menet C.portal API-ja, ha van; különben saját egyszerű vizsgálat).
//  · Fény: két közös pontfény a látható szoba lámpáihoz, a szórt égfény bent tompítva (anyag.js), napsugár az ablakon át.
//  · Lakók: a szereplok/ API figurái, napszak szerinti beosztással; a kocsmában a koccintás-emote horga:
//    dispatchEvent(new CustomEvent('kisusti:emote', { detail: { nev: 'koccint' } })) → a közeli lakók visszakoccintanak.
//  · J.belter.hol() → a szoba azonosítója, ahol a játékos van (vagy null); J.belter.kocsmaHely(i) → állóhely a kocsmában.
import * as THREE from 'three';
import { Epito } from '../geo.js';
import { prop } from '../betolto.js';
import { ph as phKellek } from '../polyhaven.js';
import { rng } from '../adat.js';
import { szereplo } from '../../szereplok/szereplo.js';
import * as KI from '../../szereplok/kiegeszitok.js';
import { BELTER_HAZAK, belterPadlo, belterBent, hazbol, hazba } from './regiszter.js';
import { M, BELSO_AMB, belso } from './anyag.js';
import { kitartAjto } from './butor.js';
import * as TEREK from './terek.js';
import { BelterHang } from './hang.js';

const AJTO_SZIN = { kocsma: () => M.festettBarna, bolt: () => M.festettZold, hivatal: () => M.festettBarna };
const LATOTAV = 42;           // m: ennél messzebbről az ajtón át sem rajzoljuk a belsőt
const UL = { dz: -0.06 };     // ülő figura: a szék közepéhez képest (a mozdulat medencéje a figura origója előtt ül)
const belsoAnyag = new Map();
const belsoKlon = m => { if (!belsoAnyag.has(m.uuid)) belsoAnyag.set(m.uuid, belso(m.clone())); return belsoAnyag.get(m.uuid); };

export class Belter {
  constructor(J) {
    this.J = J; this.V = J.V; this.terek = []; this._t = 0; this._acc = 0; this.stat = {};
    const T0 = performance.now();
    for (const B of BELTER_HAZAK) if (B.hej) { try { this._epit(B); } catch (e) { console.error('[belter] ' + B.id + ': ' + e.stack); } }
    // a padló: a belső téglalapon és a küszöbön a padló magassága (a domborzat helyett)
    const talaj0 = this.V.talaj, terek = this.terek;
    this.V.talaj = (x, z) => { for (const T of terek) { if (Math.abs(x - T.h.X) > T.r || Math.abs(z - T.h.Z) > T.r) continue; const y = belterPadlo(T.B, x, z); if (y != null) return y; } return talaj0(x, z); };
    // két közös lámpa (állandó fényszám: a shader nem fordul újra), a látható szoba lámpáihoz rendelve
    this.fenyek = [0, 1].map(() => { const L = new THREE.PointLight(0xffc68a, 0, 7.5, 1.6); L.position.set(0, -200, 0); J.scene.add(L); return L; });
    this.hang = J.hang ? new BelterHang(J.hang) : null;
    this._emote = e => this.emote(e.detail || {});
    addEventListener('kisusti:emote', this._emote);
    this.stat.epites = Math.round(performance.now() - T0);
  }

  _epit(B) {
    const J = this.J, h = B.hej, E = new Epito(), R = rng(B.id.length * 7919 + 13);
    const g = new THREE.Group(); g.name = 'belter:' + B.id; g.position.set(h.X, h.Y, h.Z); g.rotation.y = h.ry;
    const kulso = new THREE.Group(); kulso.name = 'belter-kellek';
    const K = {
      E, h, B, R, THREE, npc: [], lampak: [], celok: [], utk: [],
      ph: (id, x, z, ry = 0, s = 1, y = 0) => phKellek(id, x, y, z, ry, kulso, s),
      prop: (k, x, y, z, s = 1, ry = 0) => prop(k, x, y, z, s, ry, kulso),
    };
    K.phY = (id, x, y, z, ry = 0, s = 1) => phKellek(id, x, y, z, ry, kulso, s);
    TEREK[B.id](K);
    // ajtólap kitárva (a tanyaházé a saját, célozható lapja: azt fordítjuk be)
    if (B.id === 'konyha') this._tanyaAjto(B);
    else (B.ajtok || []).forEach((A, i) => kitartAjto(E, h, A, AJTO_SZIN[B.id]?.() || M.festettBarna, 2.75, i % 2 === 1));
    const geo = E.epit('belter-' + B.id);
    g.add(geo);
    // a kellékek (Poly Haven, Kenney) anyagai is tompított klónt kapnak; mozdulatlanok
    kulso.traverse(o => { if (o.isMesh) { o.material = belsoKlon(o.material); o.castShadow = false; o.matrixAutoUpdate = false; o.updateMatrix(); } });
    kulso.updateMatrixWorld(true);
    g.add(kulso);
    J.scene.add(g);
    g.updateMatrixWorld(true);
    // bútor-ütközők (a szoba helyi rendszeréből a világba)
    for (const [x, z, w, d, ry = 0] of K.utk) { const [a, b] = hazbol(h, x, z); this.V.utk.obb(a, b, w, d, h.ry + ry); }
    // célpontok (pl. az ágy: alvás) — láthatatlan, célozható doboz
    for (const C of K.celok) {
      const o = new THREE.Mesh(new THREE.BoxGeometry(C.w || 0.6, C.h || 0.6, C.d || 0.6), new THREE.MeshBasicMaterial({ visible: false }));
      o.position.set(C.x, C.y, C.z); g.add(o); o.updateMatrixWorld(true);
      this.V.ctx.tag(o, { kind: C.kind }); if (C.cimke) this.V.ctx.cimke(o, C.cimke, 0.6);
    }
    // napsugár az ablakokon át (egy háló szobánként)
    const sugar = this._sugarak(B); if (sugar) g.add(sugar.mesh);
    // fénylő felületek: nyerőgép-kijelző, kassza, hűtő, sorszám-kijelző, mécses
    const fx = this._effektek(K, g);
    // lakók
    const npc = K.npc.map(n => this._lako(n, g)).filter(Boolean);
    const r = Math.hypot(h.W, h.D) / 2 + 1;
    const T = { id: B.id, B, h, g, K, npc, sugar, fx, r, lathato: true, bent: 0, portal: null };
    this.terek.push(T);
  }

  /** A tanyaház célozható ajtólapja befelé kitárva (a zsanér a nyílás bal szélén). */
  _tanyaAjto(B) {
    const d = this.V.tanya?.door; if (!d) return;
    const A = B.ajtok?.[0]; if (!A) return;
    const h = B.hej, a = 2.75;
    const hx = d.position.x - 0.5, hz = d.position.z - 0.36;
    d.rotation.y = a; d.position.set(hx + Math.cos(a) * 0.5, d.position.y, hz - Math.sin(a) * 0.5);
    d.updateMatrixWorld(true);
  }

  _lako(n, g) {
    let sz;
    try { sz = szereplo(n.spec); } catch (e) { console.warn('[belter] figura:', e.message); return null; }
    const o = sz.obj; o.name = 'belter-lako';
    const ul = n.ul ? UL.dz : 0;
    o.position.set(n.x + Math.sin(n.ry) * ul, 0, n.z + Math.cos(n.ry) * ul); o.rotation.y = n.ry;
    g.add(o);
    sz.anim(n.anim);
    if (n.kellek === 'korso') sz.fog(KI.sorosKorso(), 'R'); else if (n.kellek === 'kupica') sz.fog(KI.kupica(), 'R');
    const valt = n.ul ? ['ul_beszel', 'ul_iszik', 'ul', 'ul_gesztikulal', 'ul_konyokol'] : n.pult ? ['konyokol', 'all', 'beszel'] : ['beszel', 'gesztikulal', 'all', 'konyokol'];
    return { n, sz, o, valt, t: 3 + Math.random() * 10, itt: true };
  }

  _effektek(K, g) {
    const fx = [];
    const sik = (D, mat) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(D.w, D.h), mat); m.position.set(D.x, D.y, D.z); m.rotation.y = D.ry; g.add(m); return m; };
    if (K.villogo) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd060, toneMapped: false });
      const m = sik(K.villogo, mat); fx.push({ tipus: K.villogo.tipus, m, mat, t: 0 });
    }
    if (K.hutofeny) { const mat = new THREE.MeshBasicMaterial({ color: 0xcfe6ff, toneMapped: false, transparent: true, opacity: 0.55 }); sik(K.hutofeny, mat); }
    if (K.kijelzo) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 80; const tex = new THREE.CanvasTexture(cv);
      const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); sik(K.kijelzo, mat);
      const f = { tipus: 'sorszam', cv, tex, szam: 17, t: 0 }; this._sorszam(f); fx.push(f);
    }
    if (K.mecses) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.04, 8), new THREE.MeshBasicMaterial({ color: 0xffb050, toneMapped: false })); m.position.set(K.mecses.x, K.mecses.y, K.mecses.z); g.add(m); fx.push({ tipus: 'lang', m }); }
    if (K.inga) {
      const p = new THREE.Group(); p.position.set(K.inga.x, K.inga.y, K.inga.z);
      const rud = new THREE.Mesh(new THREE.BoxGeometry(0.008, K.inga.L, 0.004), M.rez); rud.position.y = -K.inga.L / 2;
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.01, 16), M.rez); s.rotation.x = Math.PI / 2; s.position.y = -K.inga.L;
      p.add(rud, s); g.add(p); fx.push({ tipus: 'inga', m: p });
    }
    if (K.csepp) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.008, 6, 4), M.palinka); m.position.set(K.csepp.x, K.csepp.y0, K.csepp.z); g.add(m); fx.push({ tipus: 'csepp', m, D: K.csepp, t: 0 }); }
    return fx;
  }
  _sorszam(f) {
    const g = f.cv.getContext('2d'); g.fillStyle = '#120404'; g.fillRect(0, 0, 256, 80);
    g.fillStyle = '#ff3a20'; g.font = 'bold 54px Courier New, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#ff2a10'; g.shadowBlur = 12; g.fillText('A ' + String(f.szam).padStart(3, '0'), 128, 42); f.tex.needsUpdate = true;
  }

  /** Napsugár-hasábok: minden ablak belső síkjától a napfény irányában; additív, mélységírás nélkül. */
  _sugarak(B) {
    const h = B.hej, pos = [], k = [], nrm = [], idx = [];
    for (const O of B.oldalak) for (const N of O.ny) {
      if (N.ajto) continue;
      const c = Math.cos(O.r), s = Math.sin(O.r), fz = -h.t / 2 - 0.01;
      const P = (fx, y) => [O.wx + fx * c + fz * s, y, O.wz - fx * s + fz * c];
      const sarok = [P(N.x - N.w / 2, N.y), P(N.x + N.w / 2, N.y), P(N.x + N.w / 2, N.y + N.h), P(N.x - N.w / 2, N.y + N.h)];
      const b = pos.length / 3;
      for (const kk of [0, 1]) for (const p of sarok) { pos.push(...p); k.push(kk); nrm.push(s, c); }   // kifelé mutató normál (xz)
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(b + i, b + j, b + 4 + j, b + i, b + 4 + j, b + 4 + i); }
    }
    if (!pos.length) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('k', new THREE.Float32BufferAttribute(k, 1)); geo.setAttribute('kn', new THREE.Float32BufferAttribute(nrm, 2));
    geo.setIndex(idx);
    const u = { uNap: { value: new THREE.Vector3(0, 1, 0) }, uEro: { value: 0 }, uHossz: { value: 4.5 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
      vertexShader: `attribute float k; attribute vec2 kn; uniform vec3 uNap; uniform float uHossz; uniform float uEro; varying float vK; varying float vE; varying float vY;
        void main() { vec3 p = position - uNap * (k * uHossz); vK = k; vY = p.y;
          vE = uEro * clamp(dot(kn, uNap.xz) * 2.2, 0.0, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying float vK; varying float vE; varying float vY;
        void main() { if (vY < 0.0) discard; float a = vE * pow(1.0 - vK, 1.6) * 0.075; gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a, 1.0); }`,
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.name = 'belter-napsugar'; mesh.frustumCulled = false; mesh.renderOrder = 5;
    return { mesh, u };
  }

  /** A játékos szobája (vagy null). */
  hol() { const p = this.J.jatekosPoz?.() || this.J.camera.position; for (const T of this.terek) if (belterBent(T.B, p.x, p.z)) return T.id; return null; }
  /** Állóhely a kocsmában (a beszélő NPC-k kocsma-slotja): az állóasztal és a pult közt. */
  kocsmaHely(i = 0) {
    const T = this.terek.find(t => t.id === 'kocsma'); if (!T) return null;
    const pont = [[-0.2, 0.6, 2.6], [-1.7, -0.9, 0.9], [0.3, 0.9, 3.4], [-2.0, 0.7, -1.2]][Math.abs(Math.round(i)) % 4];
    const [x, z] = hazbol(T.h, pont[0], pont[1]);
    return { x, z, ry: T.h.ry + pont[2] };
  }
  /** Koccintás-emote horga: a közeli kocsmai lakók visszakoccintanak. */
  emote(d) {
    if (!/kocc|palink|pálink/i.test(d.nev || '')) return;
    const T = this.terek.find(t => t.id === 'kocsma'); if (!T || this.hol() !== 'kocsma') return;
    const p = this.J.camera.position, [px, pz] = hazba(T.h, p.x, p.z);
    for (const L of T.npc) {
      if (!L.o.visible || Math.hypot(L.n.x - px, L.n.z - pz) > 3.2) continue;
      setTimeout(() => L.sz.anim(L.n.ul ? 'ul_iszik' : 'koccint', { ujra: true }), 150 + Math.random() * 500);
      L.t = 6;
    }
  }

  _lathato(T, cam, camObj) {
    const bent = belterBent(T.B, cam.x, cam.z, 0.25);
    T.bent = belterBent(T.B, cam.x, cam.z, -0.2) ? 1 : 0;
    if (bent) return true;
    if (Math.hypot(cam.x - T.h.X, cam.z - T.h.Z) > LATOTAV) return false;
    this._fr ||= new THREE.Frustum(); this._m ||= new THREE.Matrix4(); this._sp ||= new THREE.Sphere();
    if (this._frT !== this._t) { this._frT = this._t; camObj.updateMatrixWorld(); this._m.multiplyMatrices(camObj.projectionMatrix, camObj.matrixWorldInverse); this._fr.setFromProjectionMatrix(this._m); }
    for (const A of T.B.ajtok) {
      if ((cam.x - A.x) * A.nx + (cam.z - A.z) * A.nz < -0.05) continue;   // a fal belső oldaláról (nem bent) nem látni be
      this._sp.center.set(A.x, A.y, A.z); this._sp.radius = Math.max(A.w, A.h) * 0.6;
      if (this._fr.intersectsSphere(this._sp)) return true;
    }
    return false;
  }

  update(dt) {
    const J = this.J, cam = J.camera.position; this._t += dt;
    const ora = J.S?.ido ? (J.S.ido.perc % 1440) / 60 : 12;
    const eg = this.V.eg, ej = eg?.ej ?? 0;
    BELSO_AMB.value = 0.22 + 0.36 * (1 - ej);
    // portál: a smooth-menet API-ja, ha van (egyszer regisztrálva), különben saját
    const C = J.cull;
    let hangAkt = null, legkozelebb = null, ld = 1e9;
    for (const T of this.terek) {
      if (C?.portal && !T.portal && T.B.ajtok?.length) {
        try { T.portal = C.portal({ obj: T.g, ajtok: T.B.ajtok.map(A => ({ x: A.x, y: A.y, z: A.z, nx: A.nx, nz: A.nz, w: A.w, h: A.h })), bent: c => belterBent(T.B, c.x, c.z, 0.25), tav: LATOTAV }); } catch (e) { T.portal = false; }
      }
      const sajat = this._lathato(T, cam, J.camera);
      T.lathato = T.portal ? !!T.portal.lathato || sajat : sajat;
      if (!T.portal) T.g.visible = T.lathato;
      if (!T.lathato) continue;
      const d = Math.hypot(cam.x - T.h.X, cam.z - T.h.Z) - (T.bent ? 100 : 0);
      if (d < ld) { ld = d; legkozelebb = T; }
      this._elet(T, dt, ora, cam);
    }
    // lámpák a legközelebbi látható szobához
    const [L0, L1] = this.fenyek;
    if (legkozelebb) {
      const T = legkozelebb, nyitva = T.npc.some(L => L.itt) || T.id === 'konyha';
      const ejjel = THREE.MathUtils.clamp(ej * 1.3, 0, 1), lampEro = nyitva ? (T.K.neon ? 1 : 0.55 + 0.45 * ejjel) : 0;
      T.K.lampak.slice(0, 2).forEach((l, i) => {
        const L = this.fenyek[i], [x, z] = hazbol(T.h, l[0], l[2]);
        L.position.set(x, T.h.Y + l[1], z); L.color.setHex(l[3]);
        let e = 9 * l[4] * (l[5] === 'tuz' ? 1 : lampEro);
        if (l[5] === 'tuz') e *= 0.75 + 0.25 * Math.sin(this._t * 13.1) * Math.sin(this._t * 7.3 + 1);
        L.intensity = e; L.distance = T.K.neon ? 9 : 7.5;
      });
    } else { L0.intensity = L1.intensity = 0; L0.position.y = L1.position.y = -200; }
    // hang
    const bentT = this.terek.find(T => T.bent);
    if (this.hang) {
      const T = bentT || null;
      hangAkt = T ? { id: T.id, bent: 1, zenges: T.K.hang.zenges, ir: T.K.hang.ir, zsivaj: T.K.hang.zsivaj * Math.min(1, T.npc.filter(L => L.itt).length / 5), ora: T.K.hang.ora, tuz: T.K.hang.tuz } : null;
      try { this.hang.update(dt, hangAkt); } catch (e) { /* a hang nem állíthatja meg a játékot */ }
    }
    this.radioSzol = false;
  }

  _elet(T, dt, ora, cam) {
    // napsugár
    if (T.sugar) {
      const eg = this.V.eg, s = eg?.u?.sunDir?.value, ero = eg?.nap ? eg.nap.intensity : 0;
      if (s && s.y > 0.02) {
        const c = Math.cos(T.h.ry), sn = Math.sin(T.h.ry);
        T.sugar.u.uNap.value.set(s.x * c - s.z * sn, s.y, s.x * sn + s.z * c).normalize();
        T.sugar.u.uEro.value = Math.min(1, ero / 3) * (1 - (eg.ej || 0));
      } else T.sugar.u.uEro.value = 0;
    }
    // lakók: beosztás, mozdulatváltás, odanézés
    const [px, pz] = hazba(T.h, cam.x, cam.z);
    for (const L of T.npc) {
      const [a, b] = L.n.ido || [0, 24], itt = a <= b ? ora >= a && ora < b : ora >= a || ora < b;
      if (itt !== L.itt) { L.itt = itt; L.o.visible = itt; }
      if (!itt) continue;
      L.t -= dt;
      if (L.t <= 0) {
        L.t = 6 + Math.random() * 12;
        const r = Math.random();
        if (!L.n.ul && L.n.kellek && r < 0.35) L.sz.anim('iszik', { ujra: true });
        else L.sz.anim(r < 0.55 ? L.n.anim : L.valt[Math.floor(Math.random() * L.valt.length)]);
      }
      const d = Math.hypot(L.n.x - px, L.n.z - pz);
      L.sz.nez(d < 3.2 ? cam : null);
      L.sz.update(dt);
    }
    // effektek
    for (const f of T.fx) {
      if (f.tipus === 'nyero') { f.t += dt; const k = Math.floor(f.t * 3) % 4; f.mat.color.setHSL((k * 0.17 + f.t * 0.05) % 1, 0.8, 0.55); }
      else if (f.tipus === 'kassza') f.mat.color.setHex(0x40ff70);
      else if (f.tipus === 'sorszam') { f.t += dt; if (f.t > 24) { f.t = 0; f.szam++; this._sorszam(f); this.J.hang?.play?.('kattanas', { vol: 0.2 }); } }
      else if (f.tipus === 'lang') { const s = 1 + Math.sin(this._t * 17) * 0.12 + Math.sin(this._t * 29) * 0.08; f.m.scale.set(1, s, 1); }
      else if (f.tipus === 'inga') f.m.rotation.z = Math.sin(this._t * Math.PI) * 0.16;
      else if (f.tipus === 'csepp') { f.t += dt; const u = (f.t % 1.4) / 1.4; f.m.visible = u < 0.4; f.m.position.y = f.D.y0 - u * u * 6 * (f.D.y0 - f.D.y1 + 0.02); }
    }
  }
}
