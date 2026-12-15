// Kisüsti — élő világ: madarak (2026-11-18). Egyetlen példányosított háló (egy rajzhívás) két viselkedéssel:
//  · rajok (seregély, varjú) a mezők fölött: a raj közepe lassan vándorol a játékos körüli 60–220 m-es gyűrűben,
//    a madarak a közép körül hullámzó, forgó felhőt alkotnak (seregélytánc), csapkodás és siklás váltakozik;
//  · földi csapatok (varjú, galamb) a szántón, a tarlón, a réten és a földúton csipegetnek; ha 10 m-nél közelebb
//    érsz (járművel 28 m), felröppennek, ívben elszállnak tőled, és 40–70 m-rel arrébb leszállnak.
// A rajok és a csapatok a játékossal együtt vándorolnak (ha 300 m-nél messzebb maradnak, a látótéren kívül új
// helyre ugranak), így bármerre nézel, van élet. Éjjel és esőben a madarak nincsenek kint.
// A szárnycsapás a csúcs-shaderben számolódik; a CPU képkockánként csak a madarak helyét és irányát írja (≈100 példány).
import * as THREE from 'three';
import { felulet, vizben } from './terep.js';
import { F } from './adat.js';

// csak csupasz vagy rövid talaj: a magas fű elrejtené őket
const FOLDI = new Set([F.SZANTO, F.TARLO, F.KASZALT, F.FOLDUT, F.UDVAR]);
const RAJOK = [{ db: 38, fajta: 0, R: 45, alt: 22 }, { db: 26, fajta: 0, R: 36, alt: 16 }, { db: 14, fajta: 1, R: 55, alt: 26 }];
const CSAPATOK = [{ db: 8, fajta: 1 }, { db: 6, fajta: 2 }, { db: 7, fajta: 1 }];

function madarGeo() {
  // helyi tér: +z előre, +x jobbra, +y fel. aSz: 0 törzs/farok, ±1 szárny; aT: a szárny fesztávjának aránya (0 tő … 1 hegy)
  const P = [], S = [], T = [], I = [];
  const v = (x, y, z, sz, t) => { P.push(x, y, z); S.push(sz); T.push(t); return P.length / 3 - 1; };
  // törzs: függőleges és vízszintes rombusz
  let a = v(0, 0, 0.17, 0, 0), b = v(0, 0.035, 0.02, 0, 0), c = v(0, 0, -0.14, 0, 0), d = v(0, -0.03, 0.02, 0, 0);
  I.push(a, b, c, a, c, d);
  a = v(0, 0, 0.17, 0, 0); b = v(0.04, 0, 0.02, 0, 0); c = v(0, 0, -0.14, 0, 0); d = v(-0.04, 0, 0.02, 0, 0);
  I.push(a, b, c, a, c, d);
  // farok
  a = v(0, 0, -0.1, 0, 0); b = v(0.06, 0, -0.24, 0, 0); c = v(-0.06, 0, -0.24, 0, 0); I.push(a, b, c);
  // szárnyak: tő (0,04) — könyök (0,2) — hegy (0,38), hátrahajló hegy
  for (const s of [1, -1]) {
    const r0 = v(0.03 * s, 0, 0.07, s, 0.08), r1 = v(0.03 * s, 0, -0.05, s, 0.08);
    const k0 = v(0.2 * s, 0, 0.05, s, 0.53), k1 = v(0.2 * s, 0, -0.08, s, 0.53);
    const h = v(0.38 * s, 0, -0.1, s, 1);
    I.push(r0, k0, r1, r1, k0, k1, k0, h, k1);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aSz', new THREE.Float32BufferAttribute(S, 1));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
  g.setIndex(I);
  return g;
}

const VERT = `
attribute float aSz; attribute float aT; attribute vec4 aP; attribute vec4 aQ; attribute float aF;
uniform float uIdo;
varying float vFajta; varying float vT;
#include <fog_pars_vertex>
void main(){
  // aP: hely + irány (yaw); aQ: fázis, mód (0 siklik, 1 csapkod, 2 földön: behúzott szárny), skála, bólintás
  float mod_ = aQ.y;
  float fold = mod_ > 1.5 ? 0.22 : 1.0;
  float amp = mod_ > 0.5 && mod_ < 1.5 ? 1.0 : 0.0;
  float ang = amp * sin(aQ.x) * 0.95 + (1.0 - amp) * (mod_ > 1.5 ? -0.2 : 0.1);
  vec3 lp = position;
  if (aSz != 0.0) {
    float x = lp.x * fold;
    // a hegy késik a tőhöz képest (hajlékony szárny)
    float a2 = ang + amp * 0.35 * aT * cos(aQ.x);
    lp.x = x * cos(a2);
    lp.y += abs(x) * sin(a2);
    lp.z *= mix(1.0, 0.6, 1.0 - fold);
  }
  // bólintás (x tengely), majd irány (y tengely)
  float cp = cos(aQ.w), sp = sin(aQ.w);
  lp = vec3(lp.x, lp.y * cp - lp.z * sp, lp.y * sp + lp.z * cp);
  float cy = cos(aP.w), sy = sin(aP.w);
  lp = vec3(lp.x * cy + lp.z * sy, lp.y, -lp.x * sy + lp.z * cy);
  vec3 wp = aP.xyz + lp * aQ.z;
  vFajta = aF; vT = aT;
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = `
uniform vec3 uFeny;
varying float vFajta; varying float vT;
#include <fog_pars_fragment>
void main(){
  // 0 seregély (sötét, zöldes fény), 1 varjú (fekete), 2 galamb (szürke, sötét szárnyvég)
  vec3 c = vFajta < 0.5 ? vec3(0.07, 0.075, 0.07) : vFajta < 1.5 ? vec3(0.045, 0.045, 0.05) : mix(vec3(0.42, 0.43, 0.47), vec3(0.16, 0.16, 0.18), smoothstep(0.6, 0.95, vT));
  gl_FragColor = vec4(c * uFeny, 1.0);
  #include <fog_fragment>
}`;

const rnd = Math.random;
const szog = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Madarak {
  /** V: a világ (talaj, utk); scene: jelenet. */
  constructor(V, scene) {
    this.V = V; this.t = 0; this.be = true; this.lathato = 1;
    this.rajok = RAJOK.map((R, ri) => ({
      ...R, A: new THREE.Vector2(1e5, 1e5), T: new THREE.Vector2(1e5, 1e5), y0: 0, fi: rnd() * 6.28, w: 0.1 + rnd() * 0.06,
      m: Array.from({ length: R.db }, () => ({ o: new THREE.Vector3((rnd() - 0.5) * 2, (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 2).multiplyScalar(6 + R.db * 0.25), s: rnd() * 100, f: rnd() * 6.28 })),
    }));
    this.csapatok = CSAPATOK.map(C => ({
      ...C, x: 1e5, z: 1e5, allapot: 'fold', u: 0,
      m: Array.from({ length: C.db }, () => ({ ox: (rnd() - 0.5) * 5, oz: (rnd() - 0.5) * 5, yaw: rnd() * 6.28, f: rnd() * 6.28, s: rnd() * 100, kes: 0,
        S: new THREE.Vector3(), C: new THREE.Vector3(), L: new THREE.Vector3(), dur: 1, hop: 0 })),
    }));
    this.N = this.rajok.reduce((a, r) => a + r.db, 0) + this.csapatok.reduce((a, c) => a + c.db, 0);
    const g = madarGeo();
    this.aP = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 4), 4); this.aP.setUsage(THREE.DynamicDrawUsage);
    this.aQ = new THREE.InstancedBufferAttribute(new Float32Array(this.N * 4), 4); this.aQ.setUsage(THREE.DynamicDrawUsage);
    const fajta = new Float32Array(this.N); let k = 0;
    for (const r of this.rajok) for (let i = 0; i < r.db; i++) fajta[k++] = r.fajta;
    for (const c of this.csapatok) for (let i = 0; i < c.db; i++) fajta[k++] = c.fajta;
    g.setAttribute('aP', this.aP); g.setAttribute('aQ', this.aQ); g.setAttribute('aF', new THREE.InstancedBufferAttribute(fajta, 1)); g.instanceCount = this.N;
    this.u = { uIdo: { value: 0 }, uFeny: { value: new THREE.Color(1, 1, 1) } };
    const m = new THREE.ShaderMaterial({ uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog]), vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, fog: true });
    Object.assign(m.uniforms, this.u);
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.name = 'madarak'; this.mesh.matrixAutoUpdate = false;
    scene.add(this.mesh);
    this.felszallasok = 0;
    this._f = new THREE.Vector3(); this._a = new THREE.Vector3(); this._b = new THREE.Vector3();
  }

  /** Földi pihenőhely a (px, pz) körül r1…r2 m-re; elore: a kamera előre-iránya (xz), ha a látótérbe kell tenni. */
  _hely(px, pz, r1, r2, elore = null) {
    for (let k = 0; k < 24; k++) {
      let a = rnd() * Math.PI * 2;
      if (elore && k < 16) a = Math.atan2(elore.x, elore.z) + (rnd() - 0.5) * 2.2;
      const r = r1 + rnd() * (r2 - r1), x = px + Math.sin(a) * r, z = pz + Math.cos(a) * r;
      if (!FOLDI.has(felulet(x, z)) || vizben(x, z) || this.V.utk?.inside?.(x, z, 2.5)) continue;
      return [x, z];
    }
    return null;
  }
  /** A földi csapat felszáll a mostani helyéről, és ívben a h = [x, z] leszállóhelyre repül. */
  _repul(c, h) {
    const V = this.V;
    c.allapot = 'repul'; c.u = 0;
    for (const m of c.m) {
      const sx = c.x + m.ox, sz = c.z + m.oz;
      m.S.set(sx, V.talaj(sx, sz) + 0.05, sz);
      m.ox = (rnd() - 0.5) * 6; m.oz = (rnd() - 0.5) * 6;
      const lx = h[0] + m.ox, lz = h[1] + m.oz;
      m.L.set(lx, V.talaj(lx, lz) + 0.05, lz);
      m.C.set((m.S.x + m.L.x) / 2 + (rnd() - 0.5) * 8, Math.max(m.S.y, m.L.y) + 12 + rnd() * 8, (m.S.z + m.L.z) / 2 + (rnd() - 0.5) * 8);
      m.dur = m.S.distanceTo(m.L) / (8 + rnd() * 3); m.kes = rnd() * 0.45; m.u = 0;
    }
    c.x = h[0]; c.z = h[1];
  }
  /** Felröppenés: a csapat a (px, pz) ponttól el, ívben, egy 40–70 m-rel arrébb lévő leszállóhelyre. */
  _felrebben(c, px, pz) {
    const V = this.V, ax = c.x - px, az = c.z - pz, L = Math.hypot(ax, az) || 1, d = L;
    let h = null;
    for (let n = 0; n < 8 && !h; n++) {
      const dd = 45 + rnd() * 30, aa = Math.atan2(ax, az) + (rnd() - 0.5) * 1.4;
      const x = px + Math.sin(aa) * (d + dd), z = pz + Math.cos(aa) * (d + dd);
      if (FOLDI.has(felulet(x, z)) && !vizben(x, z) && !V.utk?.inside?.(x, z, 2.5)) h = [x, z];
    }
    if (!h) h = [c.x + ax / L * 60, c.z + az / L * 60];
    this._repul(c, h); this.felszallasok++;
  }
  /** Lövés, sziréna (a fauna.zaj hívja): r m-en belül a földi csapatok felrebbennek, a raj elhúzódik a hangtól. */
  riaszt(x, z, r) {
    this.riasztasok = (this.riasztasok || 0) + 1;
    for (const c of this.csapatok) if (c.allapot === 'fold' && Math.hypot(c.x - x, c.z - z) < r) this._felrebben(c, x, z);
    for (const R of this.rajok) {
      const dx = R.A.x - x, dz = R.A.y - z, d = Math.hypot(dx, dz) || 1;
      if (d < r * 1.5) R.T.set(R.A.x + dx / d * 120, R.A.y + dz / d * 120);
    }
  }
  _rajHely(r, p, messze) {
    const a = rnd() * Math.PI * 2, d = messze ? 130 + rnd() * 70 : 45 + rnd() * 120;
    return [p.x + Math.sin(a) * d, p.z + Math.cos(a) * d];
  }

  /**
   * dt; cam: kamera; p: a játékos (gyalog vagy jármű) helye; o: {ora, eso (0..1), jarmu (bool), feny (Color)}.
   */
  update(dt, cam, p, o) {
    this.t += dt; this.u.uIdo.value = this.t;
    if (o.feny) this.u.uFeny.value.copy(o.feny);
    const nappal = o.ora > 5.3 && o.ora < 20.6, kint = this.be && nappal && (o.eso ?? 0) < 0.35;
    this.mesh.visible = kint;
    if (!kint) return;
    const elore = this._f.set(0, 0, -1).applyQuaternion(cam.quaternion); elore.y = 0; elore.normalize();
    const V = this.V, P = this.aP.array, Q = this.aQ.array, t = this.t;
    let k = 0;
    // ---------------- rajok
    for (const r of this.rajok) {
      const dA = Math.hypot(r.A.x - p.x, r.A.y - p.z);
      if (dA > 260) { const h = this._rajHely(r, p, true); r.A.set(h[0], h[1]); r.T.copy(r.A); r.y0 = V.talaj(h[0], h[1]); }
      const dT = Math.hypot(r.T.x - r.A.x, r.T.y - r.A.y);
      if (dT < 3) { const h = this._rajHely(r, p, false); r.T.set(h[0], h[1]); }
      else { const s = Math.min(dT, 4.5 * dt); r.A.x += (r.T.x - r.A.x) / dT * s; r.A.y += (r.T.y - r.A.y) / dT * s; }
      r.y0 += (V.talaj(r.A.x, r.A.y) - r.y0) * Math.min(1, dt * 0.3);
      const cx = (tt) => r.A.x + Math.cos(r.w * tt + r.fi) * r.R, cz = (tt) => r.A.y + Math.sin(r.w * tt * 1.13 + r.fi) * r.R * 0.7;
      const cy = (tt) => r.y0 + r.alt + Math.sin(tt * 0.23 + r.fi) * 5;
      for (const m of r.m) {
        const pos = (tt, out) => {
          const th = tt * 0.21 + r.fi, s = 1 + 0.4 * Math.sin(tt * 0.37 + m.o.x * 0.12) * Math.sin(tt * 0.11 + r.fi);
          const ox = m.o.x * s, oz = m.o.z * s * (0.6 + 0.4 * Math.sin(tt * 0.17));
          return out.set(cx(tt) + ox * Math.cos(th) - oz * Math.sin(th), cy(tt) + m.o.y * s + Math.sin(tt * 0.6 + m.o.z * 0.3) * 2.2, cz(tt) + ox * Math.sin(th) + oz * Math.cos(th));
        };
        const a = pos(t, this._a), b = pos(t + 0.2, this._b);
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, h = Math.hypot(dx, dz);
        const csap = Math.sin(t * 0.55 + m.s) > -0.25 || dy > 0.25;
        m.f += dt * (csap ? 15 + (m.s % 5) : 0);
        P[k * 4] = a.x; P[k * 4 + 1] = a.y; P[k * 4 + 2] = a.z; P[k * 4 + 3] = Math.atan2(dx, dz);
        Q[k * 4] = m.f; Q[k * 4 + 1] = csap ? 1 : 0; Q[k * 4 + 2] = r.fajta === 1 ? 2.2 : 1.7; Q[k * 4 + 3] = -Math.atan2(dy, h) * 0.6;
        k++;
      }
    }
    // ---------------- földi csapatok
    const riaszt = o.jarmu ? 28 : 10;
    for (const c of this.csapatok) {
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      // a mögötted maradt csapat (85 m-en túl, a hátad mögött) átrepül feletted, és előtted, 25–55 m-re száll le a földre:
      // sétán is legyen élet a közeledben (2026-11-22, atmoszféra: a Fő úton a tanya és a falu között előtte 30 m-en
      // belül egy madár sem volt). Nem ugrik elő a semmiből: a régi helyéről indul.
      const mogott = d > 85 && d <= 190 && (c.x - p.x) * elore.x + (c.z - p.z) * elore.z < -0.3 * d && (c.ujra ?? 0) < t;
      if (c.allapot === 'fold' && mogott) {
        c.ujra = t + 25;
        const h = this._hely(p.x, p.z, 25, 55, elore);
        if (h) { this._repul(c, h); this.atrepulesek = (this.atrepulesek || 0) + 1; }
      }
      if (c.allapot === 'fold' && d > 190) {
        // a látótérbe, 25–80 m-re (ha nincs alkalmas föld, marad)
        const h = this._hely(p.x, p.z, 25, 80, rnd() < 0.6 ? elore : null);
        if (h) { c.x = h[0]; c.z = h[1]; for (const m of c.m) { m.ox = (rnd() - 0.5) * 6; m.oz = (rnd() - 0.5) * 6; } }
      }
      if (c.allapot === 'fold' && d < riaszt) this._felrebben(c, p.x, p.z);
      let mind = true;
      for (const m of c.m) {
        if (c.allapot === 'repul') {
          if (m.kes > 0) { m.kes -= dt; mind = false; }
          else m.u = Math.min(1, m.u + dt / m.dur);
          // gyorsuló indulás, lassuló leszállás
          const u = m.u, e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2, uu = 0.35 * u + 0.65 * e;
          const q = 1 - uu;
          const x = q * q * m.S.x + 2 * uu * q * m.C.x + uu * uu * m.L.x, y = q * q * m.S.y + 2 * uu * q * m.C.y + uu * uu * m.L.y, z = q * q * m.S.z + 2 * uu * q * m.C.z + uu * uu * m.L.z;
          const tx = 2 * q * (m.C.x - m.S.x) + 2 * uu * (m.L.x - m.C.x), ty = 2 * q * (m.C.y - m.S.y) + 2 * uu * (m.L.y - m.C.y), tz = 2 * q * (m.C.z - m.S.z) + 2 * uu * (m.L.z - m.C.z);
          const csap = u < 0.4 || u > 0.82 || Math.sin(t * 0.9 + m.s) > 0.3;
          m.f += dt * (csap ? (u < 0.25 ? 22 : 16) : 0);
          if (m.u < 1) mind = false; else { m.yaw = Math.atan2(tx, tz); }
          P[k * 4] = x; P[k * 4 + 1] = y; P[k * 4 + 2] = z; P[k * 4 + 3] = Math.atan2(tx, tz);
          Q[k * 4] = m.f; Q[k * 4 + 1] = m.u >= 1 ? 2 : csap ? 1 : 0; Q[k * 4 + 2] = c.fajta === 2 ? 1.6 : 1.9; Q[k * 4 + 3] = -Math.atan2(ty, Math.hypot(tx, tz)) * 0.5;
        } else {
          // földön: csipeget (bólint), néha fordul és odébb szökken
          m.hop -= dt;
          if (m.hop <= 0) { m.hop = 1.5 + rnd() * 4; m.yaw += (rnd() - 0.5) * 2.4; m.ox += Math.sin(m.yaw) * 0.35; m.oz += Math.cos(m.yaw) * 0.35; }
          const x = c.x + m.ox, z = c.z + m.oz, hz = 0;
          const csip = Math.max(0, Math.sin(t * 2.6 + m.s)) ** 6;
          P[k * 4] = x; P[k * 4 + 1] = V.talaj(x, z) + 0.1 + hz; P[k * 4 + 2] = z; P[k * 4 + 3] = m.yaw;
          Q[k * 4] = 0; Q[k * 4 + 1] = 2; Q[k * 4 + 2] = c.fajta === 2 ? 1.6 : 1.9; Q[k * 4 + 3] = 0.15 + csip * 0.75;
        }
        k++;
      }
      if (c.allapot === 'repul' && mind) c.allapot = 'fold';
    }
    this.aP.needsUpdate = true; this.aQ.needsUpdate = true;
  }
  allapot() {
    return { rajok: this.rajok.map(r => ({ db: r.db, x: +r.A.x.toFixed(0), z: +r.A.y.toFixed(0) })), csapatok: this.csapatok.map(c => ({ db: c.db, x: +c.x.toFixed(0), z: +c.z.toFixed(0), allapot: c.allapot })), felszallasok: this.felszallasok, riasztasok: this.riasztasok || 0, lathato: this.mesh.visible };
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
