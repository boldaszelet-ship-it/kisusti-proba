// Kisüsti — a helyközi busz (2026-11-29, a tulajdonos: „a busz legyen volán”). D-topshelf-20261129-01 defaultja szerint
// a hangulat igen, a név és a logó nem: kék-fehér, Ikarus-jellegű (szögletes, hosszú ablaksor, kétszárnyú harmonikaajtók,
// kerek lámpák) helyközi busz, csak úti cél felirattal, cégnév és embléma nélkül.
//
// Menetrend (a falu buszvárójának táblája, vilag/faluhelyek.js): óránként (5–20 h) :10-kor indul a Megyeszékhely felé
// (nyugatra, a kapu felé; a falu buszvárójában megáll), :40-kor vissza, a Kisváros felé (nem áll meg: a déli oldalon nincs
// megálló). A busz késik: járatonként 4–24 perc, és ha a játékos a megállóban várja, egy felirat közli, mennyit.
// A busz a valódi úthálón megy (data/regions.js: kv_kp → kv_be → hid_k → hid_ny → falu_kp → kapu), a jobb sávban;
// megáll, ha előtte a játékos (gyalog vagy kocsival) az útján áll; a játékos járművével ütközik (jarmuUtkozes), a gyalogos
// játékost kitolja magából. Útvonalon kívül (a végállomásokon) rejtve vár.
//
//   import { Busz } from './busz.js';
//   J.busz = new Busz(J, V, scene, { jatekos, jarmuvek });
//   J.busz.update(dt, ora);          // képkockánként
import * as THREE from 'three';
import { NODES } from '../data/regions.js';
import { Epito } from './vilag/geo.js';
import { vaszon } from '../models/jarmuvek/alap.js';
import { jarmuUtkozes } from './jarmu.js';

export const BUSZ = {
  hossz: 11.0, szel: 2.5,
  seb: 12.5,            // m/s országúton
  sebFalu: 8.5,         // m/s a falu határán belül (x 130–360)
  gyors: 1.4, fek: 2.6, // m/s²
  sav: 1.75,            // m: a sáv közepe az út tengelyétől jobbra
  megallo: { x: 222.6, z: 11.4, var: 22 },   // a falu buszvárója (falu.js), ennyi mp-et áll
  orak: [5, 6, 7, 8, 10, 12, 14, 16, 18, 20],
  kesesMin: 4, kesesMax: 24,
  utvonal: ['kv_kp', 'kv_be', 'hid_k', 'hid_ny', 'falu_kp', 'kapu'],
};

// ---------------------------------------------------------------- a modell
let MOD = null;
function anyagok() {
  if (MOD) return MOD;
  MOD = {
    feher: new THREE.MeshStandardMaterial({ name: 'busz-feher', color: 0xeeeeea, roughness: 0.35, metalness: 0.1 }),
    kek: new THREE.MeshStandardMaterial({ name: 'busz-kek', color: 0x1f4fa0, roughness: 0.35, metalness: 0.15 }),
    uveg: new THREE.MeshStandardMaterial({ name: 'busz-uveg', color: 0x51646e, roughness: 0.06, metalness: 0.55, emissive: 0xffe2a8, emissiveIntensity: 0 }),   // este belül ég a villany
    gumi: new THREE.MeshStandardMaterial({ name: 'busz-gumi', color: 0x161616, roughness: 0.9, metalness: 0 }),
    acel: new THREE.MeshStandardMaterial({ name: 'busz-acel', color: 0xb8bcc0, roughness: 0.3, metalness: 0.9 }),
    fekete: new THREE.MeshStandardMaterial({ name: 'busz-fekete', color: 0x202224, roughness: 0.6, metalness: 0.2 }),
    sar: new THREE.MeshStandardMaterial({ name: 'busz-sar', color: 0x5a4a38, roughness: 1, metalness: 0, transparent: true, opacity: 0.55, depthWrite: false }),
    lampa: new THREE.MeshStandardMaterial({ name: 'busz-lampa', color: 0xfff4d8, emissive: 0xfff0c8, emissiveIntensity: 0.1, roughness: 0.2 }),
    hatso: new THREE.MeshStandardMaterial({ name: 'busz-hatso', color: 0x8a1010, emissive: 0xff2010, emissiveIntensity: 0.15, roughness: 0.3 }),
  };
  const kijelzo = vaszon(1024, 96, (c, w, h) => {
    c.fillStyle = '#0c0c0c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffa21a'; c.font = 'bold 64px "DIN Condensed", "Arial Narrow", Arial, sans-serif'; c.textBaseline = 'middle';
    c.textAlign = 'left'; c.fillText('671', 22, h / 2 + 3);
    c.textAlign = 'center'; c.fillText('KISÜSTFALVA – MEGYESZÉKHELY', w * 0.56, h / 2 + 3);
    c.fillStyle = 'rgba(0,0,0,0.45)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); for (let x = 0; x < w; x += 4) c.fillRect(x, 0, 1, h);   // pontmátrix
  });
  MOD.kijelzo = new THREE.MeshStandardMaterial({ name: 'busz-kijelzo', map: kijelzo, emissive: 0xffffff, emissiveMap: kijelzo, emissiveIntensity: 0.9, roughness: 0.4 });
  return MOD;
}

/** A busz modellje: +z előre, y = 0 a talaj; jobb oldal (az ajtók) a −x. Visszaad: { g, kerekek[], lampa, hatso } */
export function buszModell() {
  const M = anyagok(), E = new Epito(), L = BUSZ.hossz, W = BUSZ.szel, hw = W / 2, z0 = -L / 2, z1 = L / 2;
  const y0 = 0.42, yAbl0 = 1.32, yAbl1 = 2.36, yTeto = 3.02;
  // alváz, szoknya (kék), felépítmény (fehér), tető
  E.doboz(M.kek, 0, (y0 + 1.12) / 2, 0, W, 1.12 - y0, L);
  E.doboz(M.feher, 0, (1.12 + yTeto) / 2, 0, W - 0.02, yTeto - 1.12, L - 0.02);
  E.doboz(M.feher, 0, yTeto + 0.04, 0, W - 0.28, 0.08, L - 0.3);
  for (const s of [-1, 1]) E.henger(M.feher, s * (hw - 0.13), yTeto - 0.02, 0, 0.13, 0.13, L - 0.06, 10, 0, Math.PI / 2);
  // tetőszellőzők
  for (const z of [-3.2, 0.2, 3.4]) E.doboz(M.feher, 0, yTeto + 0.12, z, 0.85, 0.1, 0.85);
  // kék csík az ablakok alatt és fölött
  for (const s of [-1, 1]) {
    E.doboz(M.kek, s * (hw + 0.005), 1.2, 0, 0.012, 0.1, L - 0.1);
    E.doboz(M.kek, s * (hw + 0.005), yAbl1 + 0.14, 0, 0.012, 0.07, L - 0.2);
  }
  // oldalablakok: üvegsáv, köztük fehér oszlopok; az ajtók helyén nincs üveg-sáv (az ajtó saját üveg)
  const AJTOK = [[3.95, 1.25], [-0.55, 1.25]];   // [középső z, szélesség] — a jobb (−x) oldalon
  for (const s of [-1, 1]) {
    for (let z = z0 + 0.55; z < z1 - 1.35; z += 1.32) {
      const zc = z + 0.62;
      if (s < 0 && AJTOK.some(([az, aw]) => Math.abs(zc - az) < aw / 2 + 0.6)) continue;
      E.doboz(M.uveg, s * (hw + 0.012), (yAbl0 + yAbl1) / 2, zc, 0.012, yAbl1 - yAbl0, 1.18);
      E.doboz(M.fekete, s * (hw + 0.016), yAbl0 + (yAbl1 - yAbl0) * 0.62, zc, 0.01, 0.025, 1.18);   // tolóablak-keret
    }
  }
  // ajtók (jobb oldal): kétszárnyú harmonikaajtó, üveggel, fekete gumiszegéllyel
  for (const [az, aw] of AJTOK) {
    E.doboz(M.fekete, -(hw + 0.01), (y0 + 2.62) / 2, az, 0.014, 2.62 - y0, aw + 0.06);
    for (const d of [-1, 1]) E.doboz(M.uveg, -(hw + 0.02), 1.65, az + d * aw / 4, 0.01, 1.7, aw / 2 - 0.08);
    E.doboz(M.fekete, -(hw + 0.024), 1.65, az, 0.01, 1.7, 0.03);
  }
  // elejére: szélvédő (két tábla), kijelző, kerek fényszórók fekete hűtőrács-sávban, lökhárító, ablaktörlők
  E.doboz(M.uveg, 0, 1.92, z1 + 0.005, W - 0.18, 1.3, 0.02);
  E.doboz(M.fekete, 0, 1.92, z1 + 0.012, 0.05, 1.3, 0.01);
  E.doboz(M.kijelzo, 0, 2.75, z1 + 0.006, W - 0.5, 0.24, 0.015);
  E.doboz(M.fekete, 0, 0.82, z1 + 0.01, W - 0.1, 0.34, 0.02);
  E.doboz(M.fekete, 0, 0.5, z1 + 0.06, W + 0.04, 0.2, 0.12);
  for (const s of [-1, 1]) for (const dx of [0.88, 0.62]) E.add(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 14), M.lampa, s * dx, 0.82, z1 + 0.03, 0, Math.PI / 2);
  for (const s of [-1, 1]) E.doboz(M.fekete, s * 0.45, 1.36, z1 + 0.03, 0.03, 0.75, 0.02, 0, 0, s * 0.5);
  // visszapillantó tükrök (hosszú karon, az Ikarus-féle „nyúlfül”)
  for (const s of [-1, 1]) { E.doboz(M.fekete, s * (hw + 0.22), 2.4, z1 - 0.15, 0.45, 0.03, 0.03); E.doboz(M.fekete, s * (hw + 0.43), 2.1, z1 - 0.1, 0.05, 0.38, 0.18); }
  // hátulja: hátsó ablak, motorrács, lámpák
  E.doboz(M.uveg, 0, 2.05, z0 - 0.005, W - 0.5, 0.75, 0.02);
  for (let i = 0; i < 6; i++) E.doboz(M.fekete, 0, 0.62 + i * 0.07, z0 - 0.012, W - 0.7, 0.03, 0.01);
  for (const s of [-1, 1]) E.doboz(M.hatso, s * (hw - 0.22), 0.9, z0 - 0.012, 0.22, 0.32, 0.015);
  E.doboz(M.fekete, 0, 0.5, z0 - 0.05, W + 0.04, 0.2, 0.1);
  // sárfolt a szoknya alján (országúti busz)
  for (const s of [-1, 1]) E.doboz(M.sar, s * (hw + 0.018), 0.6, 0, 0.004, 0.36, L - 0.4, 0, 0, 0, { arnyek: false });
  // kerékjárati ívek (fekete), oldalsó indexek
  const KZ = [z1 - 2.25, z0 + 2.7];
  for (const s of [-1, 1]) for (const kz of KZ) E.doboz(M.fekete, s * (hw + 0.006), 0.72, kz, 0.01, 0.62, 1.25);
  const g = new THREE.Group(); g.name = 'busz';
  const test = E.epit('busz-test'); g.add(test);
  // kerekek (forognak): gumi + acélfelni
  const kerekek = [];
  const KE = new Epito();
  KE.add(new THREE.CylinderGeometry(0.5, 0.5, 0.32, 20), M.gumi, 0, 0, 0, 0, 0, Math.PI / 2);
  KE.add(new THREE.CylinderGeometry(0.3, 0.3, 0.33, 14), M.acel, 0, 0, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; KE.doboz(M.fekete, 0, Math.sin(a) * 0.19, Math.cos(a) * 0.19, 0.34, 0.05, 0.05); }
  const kerekG = KE.epit('busz-kerek');
  for (const s of [-1, 1]) for (const kz of KZ) {
    const k = kerekG.clone(); k.position.set(s * (hw - 0.2), 0.5, kz); g.add(k); kerekek.push(k);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, kerekek, M };
}

// ---------------------------------------------------------------- mozgás
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function utvonal(nyugatra) {
  const pts = BUSZ.utvonal.map(id => NODES[id]); if (!nyugatra) pts.reverse();
  // jobb sáv: minden pontot a két szomszédos szakasz jobb normálisának átlagával tolunk el
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    let n1x = 0, n1z = 0;
    for (const [u, v] of [[a, p], [p, b]]) { if (u === v) continue; const dx = v[0] - u[0], dz = v[1] - u[1], d = Math.hypot(dx, dz); n1x += -dz / d; n1z += dx / d; }
    const d = Math.hypot(n1x, n1z) || 1;
    out.push([p[0] + n1x / d * BUSZ.sav, p[1] + n1z / d * BUSZ.sav]);
  }
  const hossz = [0]; for (let i = 1; i < out.length; i++) hossz.push(hossz[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { pts: out, hossz, L: hossz[hossz.length - 1] };
}
function pont(u, s) {
  const { pts, hossz } = u; let i = 1; while (i < hossz.length - 1 && hossz[i] < s) i++;
  const t = Math.min(1, Math.max(0, (s - hossz[i - 1]) / (hossz[i] - hossz[i - 1])));
  return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
}

export class Busz {
  constructor(J, V, scene, o = {}) {
    this.J = J; this.V = V; this.o = o;
    const m = buszModell(); this.obj = m.g; this.kerekek = m.kerekek; this.M = m.M;
    this.obj.visible = false; scene.add(this.obj);
    this.U = { ny: utvonal(true), k: utvonal(false) };
    // a megálló: a nyugatra menő út hányadik méterénél
    { const u = this.U.ny; let best = 0, bd = 1e9; for (let s = 0; s < u.L; s += 0.5) { const [x, z] = pont(u, s); const d = Math.hypot(x - BUSZ.megallo.x, z - BUSZ.megallo.z); if (d < bd) { bd = d; best = s; } } this.megalloS = best; }
    this.allapot = 'var'; this.irany = null; this.s = 0; this.v = 0; this.yaw = 0; this.alltT = 0; this.kesesek = {}; this.utolso = null;
    this.proxy = { x: 0, z: 0, y: 0, yaw: 0, hossz: BUSZ.hossz, szel: BUSZ.szel, vx: 0, vz: 0, tipus: 'busz', parkol: false };
    this.stat = { jaratok: 0, megallt: 0, varakozott: 0 };
  }
  /** A következő járat késése (perc), járatonként determinisztikus. */
  keses(nap, ora, irany) { const k = nap * 100 + ora * 2 + (irany === 'ny' ? 0 : 1); let h = Math.imul(k ^ 0x9e3779b9, 2654435761) >>> 0; return BUSZ.kesesMin + (h % 1000) / 1000 * (BUSZ.kesesMax - BUSZ.kesesMin); }
  /** Indítás (próbához is): a megadott irányba, az út elejéről. */
  indit(irany, keses = 0) {
    this.irany = irany; this.u = this.U[irany]; this.s = 0; this.v = BUSZ.seb * 0.6; this.allapot = 'megy'; this.obj.visible = true; this.megallt = false; this.kesesPerc = keses;
    this.stat.jaratok++;
    const [x0, z0] = pont(this.u, 0), [x1, z1] = pont(this.u, 2); this.yaw = Math.atan2(x1 - x0, z1 - z0);
  }
  update(dt, ora) {
    if (dt <= 0) return;
    const E = this.J.E;
    // menetrend: a perc a nap elejétől; a :10-es (nyugatra) és a :40-es (keletre) járat késéssel indul. A nyugatra menő
    // ~45 mp alatt ér a megállóba, ezért az indulás a késéssel eltolt menetrendi idő előtt 1 játékperccel van.
    if (this.allapot === 'var' && ora != null) {
      const perc = ora * 60, nap = E?.now ? Math.floor(E.now() / 1440) : 0;
      for (const h of BUSZ.orak) for (const [irany, p0] of [['ny', 10], ['k', 40]]) {
        const kulcs = `${nap}:${h}:${irany}`; if (this.utolso === kulcs || this.kesesek[kulcs]) continue;
        const k = this.keses(nap, h, irany), ind = h * 60 + p0 + k - 1;
        if (perc >= ind && perc < ind + 8) { this.kesesek[kulcs] = true; this.utolso = kulcs; this.indit(irany, Math.round(k)); this.menetrendi = `${String(h).padStart(2, '0')}:${p0}`; return; }
      }
      return;
    }
    if (this.allapot !== 'megy' && this.allapot !== 'all') return;
    const u = this.u, V = this.V;
    // célsebesség: falun belül lassabban; a megálló előtt fékez; ha előtte a játékos áll, megáll
    let [x, z] = pont(u, this.s);
    // a megállónál a padkához húzódik (a sáv széléig, +0,8 m jobbra)
    if (this.irany === 'ny') { const dm = this.s - this.megalloS, k = 0.8 * (dm < 0 ? Math.max(0, 1 - -dm / 30) : Math.max(0, 1 - dm / 18)); const [xa, za] = pont(u, this.s + 1); const dl = Math.hypot(xa - x, za - z) || 1; x += -(za - z) / dl * k; z += (xa - x) / dl * k; }
    let cel = x > 130 && x < 360 && z < 60 ? BUSZ.sebFalu : BUSZ.seb;
    if (this.irany === 'ny' && !this.megallt) {
      const d = this.megalloS - this.s;
      if (d < 40) cel = Math.min(cel, Math.max(0, Math.sqrt(Math.max(0, d) * 2 * BUSZ.fek * 0.8)));
      if (d < 0.6) { this.megallt = true; this.allapot = 'all'; this.alltT = BUSZ.megallo.var; this.v = 0; this.stat.megallt++; this._erkezett(); }
    }
    if (this.allapot === 'all') { this.alltT -= dt; cel = 0; if (this.alltT <= 0) this.allapot = 'megy'; }
    // a játékos (vagy a járműve) az úton előtte?
    const P = this.J.jatekosPoz?.(); this.akadaly = false;
    if (P) {
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), dx = P.x - x, dz = P.z - z, el = dx * fx + dz * fz, ol = Math.abs(dx * fz - dz * fx);
      if (el > 3 && el < BUSZ.hossz / 2 + 10 && ol < 2.2) { cel = 0; this.akadaly = true; this.stat.varakozott += dt; }
    }
    this.v += Math.max(-BUSZ.fek * dt * (this.akadaly ? 2.5 : 1), Math.min(BUSZ.gyors * dt, cel - this.v));
    this.v = Math.max(0, this.v);
    this.s += this.v * dt;
    if (this.s >= u.L - 0.5) { this.allapot = 'var'; this.obj.visible = false; this.v = 0; return; }
    // helyzet: a busz közepe az úton; az irány a busz orra és fara közti húr (a kanyarban így nem csúszik ki)
    const [xf, zf] = pont(u, Math.min(u.L, this.s + 3)), [xr, zr] = pont(u, Math.max(0, this.s - 3));
    const yawCel = Math.atan2(xf - xr, zf - zr); let d = yawCel - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 4);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const hE = V.talaj(x + fx * 3.4, z + fz * 3.4), hH = V.talaj(x - fx * 3.4, z - fz * 3.4);
    const o = this.obj; o.position.set(x, (hE + hH) / 2, z); o.rotation.set(0, this.yaw, 0, 'YXZ'); o.rotateX(-Math.atan2(hE - hH, 6.8));
    for (const k of this.kerekek) k.rotation.x += this.v * dt / 0.5;
    // ütközés a játékos járműveivel és a gyalogos játékossal
    const px = this.proxy; px.x = x; px.z = z; px.y = o.position.y; px.yaw = this.yaw; px.vx = fx * this.v; px.vz = fz * this.v;
    const lista = this.o.jarmuvek?.lista || [];
    for (const v of lista) if (Math.abs(v.x - x) < 14 && Math.abs(v.z - z) < 14) { jarmuUtkozes([v, px]); px.x = x; px.z = z; }
    const jp = this.o.jatekos?.pos;
    if (jp && !this.o.jarmuvek?.vezet) {
      const dx = jp.x - x, dz = jp.z - z, el = dx * fx + dz * fz, ol = dx * fz - dz * fx;
      if (Math.abs(el) < BUSZ.hossz / 2 + 0.3 && Math.abs(ol) < BUSZ.szel / 2 + 0.3) {
        const ki = BUSZ.szel / 2 + 0.35 - Math.abs(ol), sg = Math.sign(ol) || 1;
        jp.x += fz * ki * sg; jp.z -= fx * ki * sg;
      }
    }
    // lámpák: este és hajnalban fényszóró; fékezéskor és álláskor féklámpa
    const ej = ora != null && (ora < 6.5 || ora > 18.5);
    this.M.lampa.emissiveIntensity = ej ? 2.2 : 0.1;
    this.M.uveg.emissiveIntensity = ej ? 0.32 : 0;
    this.M.hatso.emissiveIntensity = (cel < this.v - 0.1 || this.v < 0.2) ? 1.6 : ej ? 0.6 : 0.15;
  }
  /** A megállóba érkezéskor: ha a játékos ott vár, egy sor a késésről. */
  _erkezett() {
    const P = this.J.jatekosPoz?.(); if (!P) return;
    if (Math.hypot(P.x - BUSZ.megallo.x, P.z - BUSZ.megallo.z) > 30) return;
    const k = this.kesesPerc || 0, sor = k <= 5 ? `A ${this.menetrendi || ''} busz csak ${k} percet késett. Valami baj lehet.`
      : k < 15 ? `A ${this.menetrendi || ''} busz ${k} perc késéssel befutott. Átlagos nap.` : `A ${this.menetrendi || ''} busz ${k} percet késett. A sofőr ebédelt.`;
    this.J.ui?.hud?.toast?.(`<div><div class="ku-t-cim">Buszmegálló</div><div class="ku-t-szov">${sor}</div></div>`);
    this.utolsoUzenet = sor;
  }
}
